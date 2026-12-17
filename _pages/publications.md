---
layout: plain-page
permalink: /publications/
title: publications
nav: true
nav_order: 2
eyebrow: Publications
heading: Publications
intro: >
  Journal articles and conference contributions, in reverse chronological order.
description: Publications of Marco Crialesi-Esposito on multiphase turbulence, emulsions, atomization and GPU-accelerated multiphase solvers.
links:
  - label: Google Scholar
    icon: ai ai-google-scholar
    url: https://scholar.google.com/citations?user=FyqaJ0AAAAAJ
  - label: ORCID
    icon: ai ai-orcid
    url: https://orcid.org/0000-0002-5983-9199
---

{% include bib_search.liquid %}

<div class="publications">

<h2 class="pub-category" id="journal">Journal articles</h2>
{% bibliography --query @*[category=journal] %}

<h2 class="pub-category" id="conferences">Conference contributions</h2>
{% bibliography --query @*[category=conference] %}

</div>
