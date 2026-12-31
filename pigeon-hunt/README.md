# Pigeon Hunt

Igra u pregledniku: jedan golub pismonoša protiv 2 do 4 lovca. Nema gradnje, dovoljno je poslužiti mapu.

- `js/config.js`: balans (životi, brzine, oprema, događaji)
- `js/world.js`, `js/textures.js`, `js/gfx.js`: grad, teksture, svjetlo i vrijeme
- `js/sim.js`: pravila, let, hodanje i botovi (domaćin sobe računa partiju)
- `js/pigeon.js`, `js/hunter.js`, `js/ents.js`, `js/scenes.js`: likovi, oprema, završne scene
- `js/replay.js`: pamćenje zadnjih 15 sekundi, izbor najboljih trenutaka i okomiti video
- `js/net.js`: sobe preko PeerJS-a, `js/main.js`: upravljanje i sučelje
- `tools/make_hunters.py`: izrada modela likova iz MakeHuman podataka (CC0)

Knjižnice u `vendor/`: three.js i PeerJS (MIT), a `addons/libs/meshopt_decoder.module.js` je dio meshoptimizera (MIT).
Igra učitava sažete likove iz `models/small/`. Izvornici su u `models/`, a sažima ih `tools/pack_models.mjs`.
