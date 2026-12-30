# Diner Dish

![Diner Dish: POV, you are the plate](media/preview.jpg)

A 3D arcade game where you run a diner as the plates. Catch food at the pass, balance it on your face, get eaten off of, bathe, repeat until shattered.

Watch out for the cat, the baby, the wedding uncle, and the robot vacuum with a knife taped to it.

![A cat about to push a plate off a table](media/cat-attack.jpg)

**[Play it in your browser](https://ephemeralwind.github.io/diner-dish/)**

## Controls

| Key | Does |
|---|---|
| WASD or arrows | Run |
| Space | Dash |
| E | Yeet your food |
| Tab | Swap plate |
| V | Plate POV |
| P / M | Pause / mute |

On touch screens, drag on the left to run and use the buttons on the right.

## Run it

Open `index.html` in a browser. There is no build step. It loads three.js and its fonts from the web, so you need to be online.

## Where things are

- `js/data.js`: customers, jokes, perks and balance numbers. Start here.
- `js/game.js`: rules, input, camera and HUD
- `js/models.js`: every model, built from simple 3D shapes
- `js/audio.js`: every sound, synthesized in the browser
- `dev-bot.js`: a playtesting bot that is bad at its job

## Made with AI

The code and jokes were written with Claude. No image or audio generators were used.
