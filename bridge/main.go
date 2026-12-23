//go:build js && wasm

// Build from the pinned WoWSims checkout with -tags with_db.
package main

import (
	"bytes"
	"compress/zlib"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"syscall/js"
	"time"

	"github.com/wowsims/forever/sim/common"
	"github.com/wowsims/forever/sim/core"
	"github.com/wowsims/forever/sim/core/proto"
	"github.com/wowsims/forever/sim/core/simsignals"
	"github.com/wowsims/forever/sim/core/stats"
	"github.com/wowsims/forever/sim/priest"
	pb "google.golang.org/protobuf/proto"
)

var masks = [...]int64{priest.PriestSpellShadowWordPain, priest.PriestSpellDevouringPlague, priest.PriestSpellMindBlast, priest.PriestSpellShadowWordDeath, priest.PriestSpellMindFlay}

type session struct {
	sim               *core.Simulation
	player            *core.Character
	spells            [len(masks)]*core.Spell
	occupied, casting time.Duration
}

func start(fragment string, seconds int) *session {
	if seconds != 60 && seconds != 120 && seconds != 180 {
		panic("invalid trial length")
	}
	data, err := base64.StdEncoding.DecodeString(fragment)
	if err != nil {
		panic(err)
	}
	reader, err := zlib.NewReader(bytes.NewReader(data))
	if err != nil {
		panic(err)
	}
	defer reader.Close()
	raw, err := io.ReadAll(io.LimitReader(reader, 2176))
	if err != nil {
		panic(err)
	}
	if fmt.Sprintf("%x", sha256.Sum256(raw)) != "03d8b11e862a70bfcfee5b87ed4a76ca99f17e211032c43ebb294e2fa1dfdd47" {
		panic("candidate profile changed")
	}
	cfg := &proto.IndividualSimSettings{}
	if err = pb.Unmarshal(raw, cfg); err != nil {
		panic(err)
	}
	if cfg.Player.GetDpsPriest() == nil || len(cfg.Encounter.Targets) != 1 || cfg.Player.TalentsString != "00530200103-3-50042201251312051" {
		panic("incompatible profile")
	}
	cfg.Encounter.Duration = float64(seconds)
	cfg.Encounter.DurationVariation = 0
	cfg.Player.Rotation = &proto.APLRotation{}
	raid := &proto.Raid{Parties: []*proto.Party{{Players: []*proto.Player{cfg.Player}, Buffs: cfg.PartyBuffs}}, Buffs: cfg.RaidBuffs, Debuffs: cfg.Debuffs, Tanks: cfg.Tanks}
	sim := core.NewSim(&proto.RaidSimRequest{Raid: raid, Encounter: cfg.Encounter, SimOptions: &proto.SimOptions{Interactive: true, Iterations: 1, RandomSeed: 1}}, simsignals.Signals{})
	sim.Reset()
	sim.PrePull()
	s := &session{sim: sim, player: sim.Raid.Parties[0].Players[0].GetCharacter()}
	s.advance(0)
	for i, mask := range masks {
		for _, sp := range s.player.Spellbook {
			if sp.ClassSpellMask == mask && (s.spells[i] == nil || sp.Rank > s.spells[i].Rank) {
				s.spells[i] = sp
			}
		}
		if s.spells[i] == nil {
			panic(fmt.Sprintf("missing spell slot %d", i))
		}
		if s.spells[i].GetMetricSplitCount() != 1 {
			panic(fmt.Sprintf("unsupported damage metric split for spell slot %d", i))
		}
	}
	return s
}

func (s *session) castEnd() time.Duration {
	end := s.player.Hardcast.Expires
	if channel := s.player.ChanneledDot; channel != nil {
		end = max(end, channel.ExpiresAt())
	}
	return end
}

// A low priority marker prevents Step from jumping past the player's input.
// Account for the previous lock only up to its expiry or the next event.
func (s *session) advance(until time.Duration) {
	sim, p := s.sim, s.player
	if until < sim.CurrentTime || until > sim.Duration {
		panic("invalid clock")
	}
	reached := false
	sim.AddPendingAction(&core.PendingAction{NextActionAt: until, Priority: core.ActionPriorityLow - 1, OnAction: func(*core.Simulation) { reached = true }})
	for steps := 0; !reached; steps++ {
		from := max(sim.CurrentTime, 0)
		castEnd := s.castEnd()
		lockEnd := max(castEnd, p.GCD.ReadyAt())
		if steps > 100000 || sim.Step() {
			panic("engine stopped before input")
		}
		s.casting += max(0, min(sim.CurrentTime, castEnd)-from)
		s.occupied += max(0, min(sim.CurrentTime, lockEnd)-from)
	}
}

// Preserve a positive remainder until the engine actually unlocks.
func remaining(d time.Duration) int64 {
	if d <= 0 {
		return 0
	}
	return (d - 1).Milliseconds() + 1
}

type button struct {
	ID               int32
	Ready            bool
	Cooldown, Active int64
}
type combatStats struct {
	Intellect, Spirit, SpellPower, ShadowPower float64
}

type state struct {
	At, Busy, Casting, GCD, CastLeft int64
	Mana, MaxMana, Health, MaxHealth float64
	Level, TargetLevel               int32
	Stats                            combatStats
	Accepted                         bool
	Buttons                          [len(masks)]button
	Damage                           float64
	SpellDamage                      [len(masks)]float64
}

func (s *session) update(ms, action int) state {
	sim, p := s.sim, s.player
	s.advance(time.Duration(ms) * time.Millisecond)
	target := p.CurrentTarget
	out := state{At: sim.CurrentTime.Milliseconds(), Busy: s.occupied.Milliseconds(), Casting: s.casting.Milliseconds()}
	if action >= 0 && action < len(s.spells) && sim.CurrentTime < sim.Duration {
		sp := s.spells[action]
		if s.castEnd() <= sim.CurrentTime && sp.CanCast(sim, target) && sp.Cast(sim, target) {
			out.Accepted = true
			if sp.CurCast.GCD > 0 {
				sim.NeedsInput = false
			}
		}
	}
	out.Mana = p.CurrentMana()
	out.MaxMana = p.MaxMana()
	out.Health = p.CurrentHealth()
	out.MaxHealth = p.MaxHealth()
	out.Level = p.Level
	out.TargetLevel = target.Level
	out.Stats = combatStats{
		Intellect:   p.GetStat(stats.Intellect),
		Spirit:      p.GetStat(stats.Spirit),
		SpellPower:  p.GetStat(stats.SpellDamage),
		ShadowPower: p.GetStat(stats.ShadowDamage),
	}
	out.GCD = remaining(p.GCD.TimeToReady(sim))
	out.CastLeft = remaining(s.castEnd() - sim.CurrentTime)
	for i, sp := range s.spells {
		b := button{ID: sp.ActionID.SpellID, Ready: sim.CurrentTime < sim.Duration && s.castEnd() <= sim.CurrentTime && sp.CanCast(sim, target), Cooldown: remaining(sp.TimeToReady(sim))}
		if dot := sp.Dot(target); dot != nil && dot.IsActive() {
			b.Active = remaining(dot.RemainingDuration(sim))
		}
		out.Buttons[i] = b
		// The engine increments TotalDamage when a result lands, including
		// delayed impacts and periodic ticks. Reading it does not consume RNG.
		out.SpellDamage[i] = sp.SpellMetrics[target.UnitIndex].TotalDamage
		out.Damage += out.SpellDamage[i]
	}
	return out
}

func main() {
	core.SetRunningInWasm()
	priest.RegisterPriest()
	common.RegisterAllEffects()
	var s *session
	js.Global().Set("shadowStep", js.FuncOf(func(_ js.Value, args []js.Value) (result any) {
		defer func() {
			if e := recover(); e != nil {
				s = nil
				result = fmt.Sprint(e)
			}
		}()
		if args[0].Type() == js.TypeString {
			s = start(args[0].String(), args[1].Int())
			return "ready"
		}
		if s == nil {
			return "no active trial"
		}
		snap := s.update(args[0].Int(), args[1].Int())
		data, err := json.Marshal(snap)
		if err != nil {
			panic(err)
		}
		return string(data)
	}))
	select {}
}
