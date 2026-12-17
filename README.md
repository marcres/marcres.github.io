# marcres.github.io

Personal academic website of **Marco Crialesi-Esposito** — fluid mechanics, multiphase turbulence and GPU-accelerated
direct numerical simulation.

Live site: <https://marcres.github.io>

## Structure

| Path | Content |
| --- | --- |
| `_pages/` | Pages (home, research, publications, news, students, CV) |
| `_data/research.yml` | Research topics, paper summaries, figures and videos |
| `_data/cv.yml` | CV entries |
| `_bibliography/papers.bib` | Publications |
| `_news/`, `_positions/` | News items and open positions |
| `_layouts/`, `_includes/`, `_sass/` | Site layouts and styles |
| `assets/` | Images, videos, scripts and the CV PDF |

## Local preview

```bash
bundle install
bundle exec jekyll serve --livereload
```

The site is then available at <http://localhost:4000/>.

## Deployment

Every push to `main` builds the site with GitHub Actions (`.github/workflows/deploy.yml`) and publishes it to the
`gh-pages` branch.

## Credits

Built with [Jekyll](https://jekyllrb.com/) on top of the [al-folio](https://github.com/alshedivat/al-folio) theme
(MIT License).
