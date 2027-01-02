# ADR 3: Keep finished maps outside git

- **Status:** accepted on 2 January 2027. Steps 1 and 2 are done. Step 3, Barcelona, waits for theletterf
- **Decided by:** Andrea (@akira28)

## Context

A finished map is in git: the `world` folder of each city. A rebuild writes most of its files anew, so git keeps nearly all of it again each time. Measured on 2 January 2027, six days after the repository was created:

| What | Size |
| --- | --- |
| The repository | 0.73 GB |
| One full download of the files, compressed | 394 MB |
| Of which the two `world` folders | 234 MB (59%) |
| All versions of Rome's map in the history | about 400 MB |
| Added by the last rebuild of Rome (#263) | 166 MB |

GitHub [recommends staying under 10 GB](https://docs.github.com/en/enterprise-server@3.23/repositories/creating-and-managing-repositories/repository-limits). At this pace that is about 11 weeks away. The number of files is not the trouble: Rome's folder has 3,244. The weight of the data is. This is no emergency, but every rebuild before the change makes the history heavier for good.

## Decision

Keep the code in git, and publish each finished map as an archive on a GitHub Release of its own.

1. After a rebuild, a city's `world` folder is packed into one archive, 156 MB for Rome, and attached to a release such as `map-roma-2027.01.02.1218`, named after the day and time. (The first one, `map-roma-2027-01-02`, has no time yet.)
2. Git keeps one small file, `maps.json`, with the release and the checksum for each city. An old commit still builds, because its `maps.json` names the map it was made with.
3. The build fetches that archive, checks it and unpacks it where the files are today. The game and its web addresses stay the same.

How to use it is in the README, under [Where the maps are](../../README.md#where-the-maps-are).

### What happens at each stage

```mermaid
flowchart TD
  subgraph one["1. New map, only when the map changes"]
    make["Rebuild the city"] --> wait["Waiting room<br>holds the archive"]:::new
  end
  subgraph two["2. Pull request, for a map or for code"]
    fetch1["Fetch the map that maps.json names"]:::new
    fetch1 --> checks1["Checks on GitHub"]
    fetch1 --> rome1["Preview of Rome,<br>built by GitHub"]
    fetch1 --> bcn1["Preview of Barcelona,<br>built by Cloudflare"]
  end
  subgraph three["3. Merge to main"]
    fetch2["Fetch the same map"]:::new
    pack["Publish a map"]:::new --> release["Map release<br>holds the archive"]:::new
    fetch2 --> checks2["Checks on GitHub"] -->|if they pass| version["Release of the game,<br>with no map in it"]
    fetch2 --> rome2["Rome goes live"]
    fetch2 --> bcn2["Barcelona goes live"]
  end
  wait -->|new line in maps.json| two
  wait -.->|archive| fetch1
  wait -.->|archive| pack
  release -.->|archive, or from the waiting room<br>until it is there| fetch2
  two -->|merge| three
  classDef new stroke:#2a78d6,stroke-width:3px
```

Boxes with a thick blue border are new. The rest is as before; the sites never waited for the checks on `main`, only the release of the game does.

## Steps

Each is a pull request of its own.

1. **Tools (done).** `tools/maps.mjs` packs, publishes, fetches and checks a map, and the workflow *Publish a map* does the publishing on GitHub, started by hand.
2. **Rome (done).** Its map is on the release `map-roma-2027-01-02` and out of git. All 3,244 files came back from the release as git had them.
3. **Barcelona.** The same for its map. Its other files move from `public/` to `cities/barcelona/public/`, as Rome has them: metro and stop recordings, monuments, pictures and icons. `public/` then holds only what all cities share. Several map tools write straight to `public/world` and change with it.
4. **Publishing by itself (done).** At first a person had to start *Publish a map*. Now a new map waits in a public Cloudflare R2 bucket while its pull request is open, and merging makes the release. The checksum in `maps.json` decides what may become one, so whoever merges decides, and the bucket needs no trust. A branch with the map in it would have done as well, but GitHub keeps what was pushed for a time nobody can tell, even after the branch is gone.
5. **A saved copy for the checks.** Only if fetching turns out slow: GitHub can keep the archive between runs. So far it does not: Rome's map is there in about six seconds.

## What else we looked at

| Instead | Why not |
| --- | --- |
| Cloudflare R2 for good, not only while a map waits | [Free to 10 GB, then $0.015 per GB a month](https://developers.cloudflare.com/r2/pricing/), but one more account and key to share. Releases are free, with [no limit on total size or bandwidth](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) and under 2 GiB a file |
| Stay in git and split the folder | Least work, but the repository keeps growing |
| Build Rome on Cloudflare, as Barcelona is | Cloudflare builds from the repository too, so the map would still have to be in it. Nor can it make the map: [a build stops after 20 minutes](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), a rebuild takes hours |

## Consequences

- The repository grows with the code, no longer with every rebuild.
- **A map that cannot be fetched** stops the build with a message. The live site stays as it is.
- **A build needs the network** the first time, and again when `maps.json` names another map.
- **Releases of maps must stay.** Without them older commits no longer build.
- **Reviews show less:** one changed line. Publishing therefore also prints what changed on the map, for the pull request.
- **Barcelona is built on Cloudflare,** so its build has to fetch the map there. Step 3 tries that on a preview first.

## Still open

- theletterf: may Barcelona's map and files move as in step 3?
- Both: shrink the old history later? That would free much of the 0.73 GB, but everyone would have to download the repository again and open pull requests would have to be redone. It can wait, as the history grows slowly after the move.
