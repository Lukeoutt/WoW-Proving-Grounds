# Local gear and character pipeline

The approved Human Priest is a private composed export. Its texture atlas
and enabled robe and foot geosets come from the supplied asset. The compact
bundle keeps the 4,232 referenced vertices, 6,786 triangles, 97 active joints,
three referenced atlases and the selected animation clips. Character select
and the arena use the same class appearance. The user saw the model in both
screens and confirmed forward locomotion and a Shadow Word: Pain cast. Other
clips have data and deformation checks. A live check of the newer landing
blend and other action animations is still due.

## Item data and the actual coverage

The seven supplied CSV tables are for Forever **1.60.1.71619**. Run
`node scripts/index-gear.mjs <CSV-directory> 1.60.1.71619` to create a private
index. The join uses Item ID, InventoryType and default modified appearance,
then joins ItemAppearance to ItemDisplayInfo and groups its body and model
material references. The script preserves raw resource and group values.

| Item | Checked build-specific chain |
| --- | --- |
| Truefaith Vestments | 14154 → default appearance 67108 → display 25203. Item and ItemSparse show inventory type 20, armor class 4 and cloth subclass 1. The Forever item page places it in Chest. It has geoset groups `[2,0,1,0,0,0]`, six body material references and no model material rows. |
| Acolyte's Shoes | 59 → default appearance 63241 → display 3261. Item reports inventory type 8 with the same armor, cloth and Material value 7. The Forever item page places it in Feet. Display 3261 has a section 7 material reference, resource 25011, and no standalone model resources. |

The input contained 32,080 Item rows and 19,470 ItemSparse rows. The supported
chest and feet filters found 3,322 items, of which 3,261 joined to a default
display. Sixty-one are unresolved. None of the joined records with an
InventoryType in ItemSparse conflicted with Item. This measures metadata
coverage. It does not measure rendered gear. Verified item labels are from
[Truefaith Vestments](https://www.wowhead.com/forever/item=14154/truefaith-vestments)
and [Acolyte's Shoes](https://www.wowhead.com/forever/item=59/acolytes-shoes).

The [ItemDisplayInfo reference](https://wowdev.wiki/DB/ItemDisplayInfo) explains
slot-specific group fields. The actual exports show separate six-value geoset
and attachment groups, two-value model resource arrays and separate texture
resource tables. The project does not assume an older positional enum layout
or interpret every group as a mesh toggle. A live per-item compositor still
needs same-build texture and model resource resolution, per-body slot masks,
texture section rules and attachment validation. A baked body atlas can affect
several geosets, so hiding a single boot or robe mesh is insufficient.

## Usable outfit path

Pack a composed, authorized, textured glTF with the provided Node packer.
Register the bundle in the ignored file `.local-models/outfits.json` under
`outfits`. Each entry contains `classId`, `body`, `build`, `asset` and
`gear` with numeric `chest` and `feet` IDs. The Backpack resolves the whole
worn combination. It applies a new appearance only after the staged model
loads. The current combat session and WoWSims equipment are independent.
The approved chest plus shoes are the sole composed variant now. A second
same-body export with exactly one changed slot is the next visual test.

The supplied raw batch reports 136 successful character exports and nine
missing-root failures. Several models contain raw customization geosets
without a composed atlas. The attachment export stopped around 1,249 of 34,609
attempted outputs. Neither batch is a verified wearable catalog.

## Whitemane display investigation

Forever 1.60.1.71619 display 2043 selects model 7599 and extra 655.
Extra 655 supplies race 1, sex 1 and 11 customization choices. The local
`TextureFileData.MaterialResourcesID` join confirms standard bake resource
132274 → FileDataID 569884 and HD resource 132275 → FileDataID 1008314.
The user previewed the 11-choice import with the HD bake and observed
light hair and the red-and-gold body and boots.

`NPCModelItemSlotDisplayInfo.NpcModelID` references
`CreatureDisplayInfoExtra.ID`. The installed build has eight rows for 655.
Slot numbers here are NPC indices. The exporter maps them to its own
equipment slots. [Build schema](https://github.com/wowdev/WoWDBDefs/blob/master/definitions/NPCModelItemSlotDisplayInfo.dbd)
and [wow.export NPC mapping](https://github.com/Kruithne/wow.export/blob/main/src/js/db/caches/DBNpcEquipment.js).

| NPC Slot | Display | Resolved resources |
| --- | --- | --- |
| 0 Head | 175160 | Model resource 17265 → female Human mesh **141415**. Material 21762 → **141432**. |
| 1 Shoulders | 175161 | Model resource 16839 → **143303** left and **143602** right. Material 24219 → **144148** for both. |
| 2 Shirt | 175162 | Female body textures 162977 and 160314. |
| 3 Chest | 175163 | Body textures 151302, 148897, 164765 and 162080. Trousers group value 0. |
| 5 Legs | 175164 | Body textures 157529 and 154919. Trousers group value 0. |
| 6 Feet | 175165 | Body texture 152713. |
| 8 Hands | 175166 | Body textures 148897 and 153818. |
| 9 Tabard | 175167 | Body textures 162977 and 160314. Tabard group value 1. |

The exporter applies `1 + GeosetGroup` in these slots. Chest and legs
select Trousers1 (1301). The tabard selects Tabard2 (1202). This explains
the narrow front panel in the custom geoset preview and the larger
silhouette when Trousers2 or Trousers3 is manually selected. The numeric
mapping is verified. A composed 2043 export still needs visual and animation
checks. [wow.export geoset rules](https://github.com/Kruithne/wow.export/blob/main/src/js/db/caches/DBItemGeosets.js)
and [shoulder position rules](https://github.com/Kruithne/wow.export/blob/main/src/js/db/caches/DBComponentModelFileData.js).

Open High Inquisitor Whitemane (NPC 3977) in wow.export's **Creatures**
tab and select display 2043 for the direct preview. Export a new animated
glTF from there with its textures and buffers after checking the hat,
shoulders and tabard. This path uses the NPC display records directly.

The separate local Characters import `Whitemane-display-2043-attachments-preview.json`
uses wearable IDs. Item 7720 resolves to display 16224, which has the same
hat geometry and crimson material as the NPC display and different helmet
visibility values (249/305 versus 0/0). Item 7059 resolves to display
9574, which matches 175161 across all exported display fields except ID,
including both model-material rows. Slots 3 and 30 preview both shoulders.
The exact NPC displays have no wearable item aliases in the supplied tables.
The preview JSON still requires applying the HD bake. Keep its result
provisional until compared with display 2043.
