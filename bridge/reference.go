//go:build !wasm

// Run inside the pinned upstream WoWSims checkout with -tags with_db.
// This native recorder uses the upstream event queue and class registrations.
// It does not import the arena bridge or consume a bridge-generated snapshot.
package main

import (
	"bytes"
	"compress/zlib"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/wowsims/forever/sim"
	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
	"github.com/wowsims/forever/sim/core/simsignals"
	"github.com/wowsims/forever/sim/core/stats"
	pb "google.golang.org/protobuf/proto"
)

type replayContext struct {
	EngineRevision, GameBuild, ProfileSha256, RNG, Scenario string
	HotfixPush, DurationMs                                  int
	Seed                                                    int64
	SpellIds                                                []int32
}

type replaySpec struct {
	Context json.RawMessage
	Trace   [][]int
}

type result struct {
	At                 int64
	Level, TargetLevel int32
	Accepted           bool
	Stats              struct{ Intellect, Spirit, SpellPower, ShadowPower float64 }
	Mana, MaxMana      float64
	Health, MaxHealth  float64
	Damage             float64
	SpellDamage        []float64
}

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func read(path string) []byte {
	data, err := os.ReadFile(path)
	check(err)
	return data
}

func profile(path, digest string) *proto.IndividualSimSettings {
	_, encoded, ok := strings.Cut(strings.TrimSpace(string(read(path))), "#")
	if !ok {
		panic("candidate URL has no profile")
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	check(err)
	reader, err := zlib.NewReader(bytes.NewReader(data))
	check(err)
	defer reader.Close()
	raw, err := io.ReadAll(io.LimitReader(reader, 2176))
	check(err)
	if fmt.Sprintf("%x", sha256.Sum256(raw)) != digest {
		panic("profile digest does not match replay spec")
	}
	settings := &proto.IndividualSimSettings{}
	check(pb.Unmarshal(raw, settings))
	if settings.Player.GetDpsPriest() == nil || len(settings.Encounter.GetTargets()) != 1 {
		panic("expected a Shadow Priest and one target")
	}
	return settings
}

func main() {
	if len(os.Args) != 3 {
		panic("usage: reference SPEC.json CANDIDATE.url.txt")
	}
	var spec replaySpec
	var context replayContext
	check(json.Unmarshal(read(os.Args[1]), &spec))
	check(json.Unmarshal(spec.Context, &context))
	if context.EngineRevision != "262e1ca1ebcdb3a54d3c3b2c10f4478accab5def" ||
		context.RNG != "standard" || context.Scenario != "fixed-profile-timed-manual" ||
		len(context.SpellIds) != 5 || (context.DurationMs != 60000 && context.DurationMs != 120000 && context.DurationMs != 180000) {
		panic("unsupported replay context")
	}
	duration := time.Duration(context.DurationMs) * time.Millisecond
	settings := profile(os.Args[2], context.ProfileSha256)
	settings.Encounter.Duration = duration.Seconds()
	settings.Encounter.DurationVariation = 0
	settings.Player.Rotation = &proto.APLRotation{}
	sim.RegisterAll()
	engine := core.NewSim(&proto.RaidSimRequest{
		Raid: &proto.Raid{
			Parties: []*proto.Party{{Players: []*proto.Player{settings.Player}, Buffs: settings.PartyBuffs}},
			Buffs:   settings.RaidBuffs,
			Debuffs: settings.Debuffs,
			Tanks:   settings.Tanks,
		},
		Encounter:  settings.Encounter,
		SimOptions: &proto.SimOptions{Interactive: true, Iterations: 1, RandomSeed: context.Seed},
	}, simsignals.Signals{})
	engine.Reset()
	engine.PrePull()
	player := engine.Raid.Parties[0].Players[0].GetCharacter()
	target := player.CurrentTarget
	var book []*core.Spell
	for _, id := range context.SpellIds {
		var selected *core.Spell
		for _, spell := range player.Spellbook {
			// Triggered variants can share the castable rank's spell ID.
			if spell.ActionID.SpellID == id && spell.ActionID.Tag == 0 {
				if selected != nil {
					panic(fmt.Sprintf("ambiguous untagged reference spell ID %d", id))
				}
				selected = spell
			}
		}
		if selected == nil || selected.GetMetricSplitCount() != 1 {
			panic(fmt.Sprintf("missing spell or unsupported split for ID %d", id))
		}
		book = append(book, selected)
	}

	samples := make([]result, 0, len(spec.Trace))
	previous := -1
	for _, event := range spec.Trace {
		if len(event) != 2 || event[0] < 0 || event[0] < previous || event[0] > context.DurationMs ||
			event[1] < -1 || event[1] >= len(book) {
			panic("invalid trace")
		}
		at, slot := event[0], event[1]
		previous = at
		engine.AddPendingAction(&core.PendingAction{
			NextActionAt: time.Duration(at) * time.Millisecond,
			Priority:     core.ActionPriorityLow - 1,
			OnAction: func(simulation *core.Simulation) {
				r := result{At: simulation.CurrentTime.Milliseconds(), Level: player.Level, TargetLevel: target.Level}
				if slot >= 0 && simulation.CurrentTime < duration &&
					player.Hardcast.Expires <= simulation.CurrentTime &&
					(player.ChanneledDot == nil || player.ChanneledDot.ExpiresAt() <= simulation.CurrentTime) {
					spell := book[slot]
					r.Accepted = spell.CanCast(simulation, target) && spell.Cast(simulation, target)
					if r.Accepted && spell.CurCast.GCD > 0 {
						simulation.NeedsInput = false
					}
				}
				r.Mana, r.MaxMana = player.CurrentMana(), player.MaxMana()
				r.Health, r.MaxHealth = player.CurrentHealth(), player.MaxHealth()
				r.Stats.Intellect = player.GetStat(stats.Intellect)
				r.Stats.Spirit = player.GetStat(stats.Spirit)
				r.Stats.SpellPower = player.GetStat(stats.SpellDamage)
				r.Stats.ShadowPower = player.GetStat(stats.ShadowDamage)
				for _, spell := range book {
					damage := spell.SpellMetrics[target.UnitIndex].TotalDamage
					r.SpellDamage = append(r.SpellDamage, damage)
					r.Damage += damage
				}
				samples = append(samples, r)
			},
		})
	}
	for steps := 0; len(samples) < len(spec.Trace); steps++ {
		if steps >= 100000 || engine.Step() {
			panic("upstream engine stopped before replay completed")
		}
	}
	check(json.NewEncoder(os.Stdout).Encode(map[string]any{
		"kind": "upstream-reference", "source": "https://github.com/wowsims/forever/tree/" + context.EngineRevision,
		"runner":  "bridge/reference.go · native pinned WoWSims core with independently scheduled actions",
		"context": spec.Context, "trace": spec.Trace, "samples": samples,
	}))
}
