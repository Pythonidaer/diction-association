# Source inspection: SWOW-EN18

Inspected from https://smallworldofwords.org/en/project/research and https://github.com/SimonDeDeyne/SWOWEN-2018.

## Download

- Research page section **English Data (SWOW-EN18)** — zip labeled ~80 MB
- No registration required
- GitHub repo contains processing scripts, not redistributable data files

## Import file used by this project

`strength.SWOW-EN.R123.csv` produced by `createAssoStrengthTable.R`:

| Column | Meaning |
|--------|---------|
| `cue` | Cue word |
| `response` | Associate response |
| `R123` | Response frequency across R1+R2+R3 |
| `N` | Total responses for the cue |
| `R123.Strength` | `R123 / N` conditional probability |

Tab-delimited; R users must read with `quote=''` because words may contain quotation marks. Python importer uses `csv.QUOTE_NONE`.

## License

Creative Commons Attribution-NonCommercial-NoDerivs 3.0 Unported.

Upstream statement: use for personal/research purposes; cannot redistribute (including on OSF) or use commercially without prior permission.

## Human-elicited

Yes — online participants 2011–2018; three continued associations per cue.
