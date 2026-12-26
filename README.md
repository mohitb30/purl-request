# Purl Request

**Your GitHub, knitted. Badly.** An agent that lives on a [Fly.io Sprite](https://sprites.dev) and knits you an ugly sweater out of what you really did on GitHub.

![The Force Pusher, 91 out of 100 ugly](picture.jpg)

*(Sample data. Robin and the sheep are made up.)*

- **Five bands, five true stories.** Pushes, merges, reviews, releases: the knitter picks what is worth wearing and gives each a motif.
- **Moth holes are your loose ends.** A pull request or issue nobody touched for two weeks, or a project with failing checks, eats a hole in the wool. Older ends make bigger holes. Click one to go and fix it, and the hole is darned with a heart by morning.
- **The hem comes undone** when you stop pushing, a row a day. A push knits it back.
- **You can knit it for real.** Every sweater comes with a chart, a yarn list in metres and instructions, for a 100 cm chest in bulky yarn.

## What makes it an agent

`agent.mjs` gives a model five tools: read the activity, read the loose ends, look in the wardrobe, knit a **swatch**, and **send**. The swatch is the interesting one. Ugliness is counted in code (clashing neighbours, number of yarns, variety, trimmings, sleeves that don't match), so the model can't just say that it did well. It gets a score and what is holding it back, and changes the design. `send` refuses anything too tasteful until it has tried three times, and refuses any story that isn't in the customer's own activity.

It remembers: past sweaters, open ends and darned holes live on the Sprite's disk. A Sprites automation wakes it every night to knit the owner's next one, and it goes back to sleep. If the model is unavailable, a fixed house pattern fills the order, and the log says so.

## Connectors, and no keys

The program holds no credentials. `sprite/start.sh` asks the Sprite for two connectors by host name and uses their gateway addresses:

| Connector | Host | What it can do |
| --- | --- | --- |
| Custom API | `api.github.com` | read public data, with a token that has no other permission |
| Custom API | `generativelanguage.googleapis.com` | call the model |

There is a ready-made GitHub connector too. It asks for read and write access to private repositories, which a shop window for strangers should not have, so this one uses a token that can only read what is public.

## Run it

On your own computer, without any connector (GitHub allows a few orders an hour that way, and the house pattern does the design):

```sh
node server.mjs        # http://localhost:8080, Node 20 or later, no packages
npm test
```

On a Sprite: add the two connectors with the name prefix `purl-request`, then `sh sprite/setup.sh your-org`.

## Files

| | |
| --- | --- |
| `sweater.mjs`, `motifs.mjs` | the arithmetic: a design becomes stitches, holes, ugliness and a yarn list; shared by the server, the page and the chart |
| `agent.mjs`, `models.mjs` | the knitter and its model |
| `github.mjs` | activity and loose ends |
| `server.mjs` | the shop: plain Node, no packages |
| `public/` | the catalogue page, the portrait and the chart |
| `sprite/` | what runs on the Sprite, and how to put it there |

Built for Fly.io's 12 Days of Hack-mas 2026 by Mohit Babel, with Claude (Anthropic) as an AI coding assistant. MIT licence. Fonts: Caprasimo and Cabin, SIL Open Font License. Not affiliated with GitHub.
