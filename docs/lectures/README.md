# Lecture transcripts and notes

Auto-generated Panopto captions (errors possible). Raw files are in `transcripts/`; they are long (1,600–2,400 lines each), so search them (e.g. `grep -n -i "keyword" docs/lectures/transcripts/*.txt`) rather than reading them in full.

## Index
| File | Session | What matters for our project |
|---|---|---|
| lecture01.txt | Intro, organisation, project, exam | Exam structure, dates, project rules and evaluation criteria (third hour) |
| lecture02.txt | Grading rules, mapping/encoding basics | Project/report grading logic; expressiveness schema "important at the exam" |
| lecture03.txt | Basic charts | Scatterplot (versatile, aspect ratio, overplotting, binning, trend lines), connected scatterplot, line/area/bar rules, radial variants |
| lecture04.txt | Colour and design exercises | Interaction/haptics ideas |
| lecture05.txt | Design principles, task abstraction | Deliberate/functional design; how to argue the project's value |
| lecture06.txt | Design exercise (in groups) | Skills exercise |
| lecture07.txt | Models and processes | Nested model, domain situation, exam-style questions |
| lecture08.txt | Multivariate | Radar, glyphs, parallel coordinates, "convince me" cases (pie etc.) |
| lecture09.txt | Time-oriented data | Time arrangement/scope/scale, tasks, small multiples vs animation, Gapminder-style bubble trails, horizon graphs |
| lecture10.txt | Geospatial | Map projections and cartograms; low relevance |
| lecture11.txt | Graph visualization (also mentions project presentations that Wednesday) | Low relevance |
| lecture12.txt | 3D visualization (hackathon sign-up mentioned) | Low relevance |
| lecture13.txt | Visual analytics | Interaction speed thresholds, insight, project report deadline mention |
| thesis-project-pitches.txt | Lecturer's thesis topics | Not relevant to the course project |

Not in transcripts: the TA sessions (5 Design Sheets, industry customer, visualization critique catalog) and lecture03's critique hour (prerecorded on Brightspace).

## Notes relevant to the group's design (from the transcripts)
**Scatterplot (lecture03).** Lecturer: "if you want an easy go at the exam, make a scatterplot in your project"; position used twice, strongest channel. Think about: zoom level (changes perceived correlation), aspect ratio (no silver bullet; try several), tick marks (extended Wilkinson), grid lines (only if reading values is a task), trend line (only if the trend matters; grey or dotted, never as prominent as the data), mean lines forming quadrants (Rotten Tomatoes vs IMDb example: interesting items are in off-diagonal quadrants), shape/size of dots (rectangles for uncertainty), overplotting (transparency, small jitter, which distorts), overcrowding (binning with hexagons, heatmap).

**Connected scatterplot (lecture03).** Scatter of two variables where each point also has a time stamp; connect points in time order to form a trajectory (gas price vs miles driven, 1956–2010). Works when the trajectory is not too random; if it looks like a random walk, don't use it, but "it's worth a try". Resolves the open question in `design.md`: for our squad value vs points per season it is plausible, but clubs jump around, so test with real data. Lecture09: time can be mapped to connection (line), width or brightness for ordinal time; not to shape or colour.

**Time and animation (lecture09).** Two principled ways: time to space (small multiples) or time to time (animation). Gapminder-style animation: all items move; selected items leave a trail, i.e. a connected scatterplot built interactively; other items are backdrop without tails. Direct template for our "connected" mode: select clubs, play seasons, see trails. Use of animation for exploration, not decoration.

**Dot maps/normalisation (lecture03).** Normalise by a base quantity or the map just shows population. Same idea for us: raw squad value in M€ is affected by market inflation across seasons; see normalisation options in `decisions.md`.

**Radar (lecture08, reading03).** Needs common scales, meaningful axis order and transparent fills. The lecturer says for unusual choices "convince me" and expect the discussion at the exam.
