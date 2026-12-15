<h1 align="center">Saveetha Campus Tour</h1>
<p align="center"><strong>Get to know Saveetha Engineering College before your first day.</strong><br>
Thandalam, Chennai · Interactive 3D walkthrough · Desktop and mobile</p>

<p align="center">
  <a href="https://saveetha-tour-third-9cfdeb7.vercel.app/"><strong>Launch the tour ↗</strong></a> &nbsp; · &nbsp;
  <a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=entrance&amp;mode=walk">Start at the entrance</a> &nbsp; · &nbsp;
  <a href="ROADMAP.md">Help build the campus</a>
</p>

<a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=block&amp;intro=0&amp;cam=432.2,79,-245.26,270.79,9,-265.7"><img width="100%" src="https://github.com/user-attachments/assets/4a9a1afe-a0fb-4d4d-9d9e-2bae80824067" alt="Aerial view of the 3D Engineering College model with its curved glass front, orange walls and rooftop solar panels"></a>

## From the front gate to your first class

Which building is Engineering? What does the entrance look like from the road? Where do students meet for lunch?

Our goal is to make those questions easier to answer before you arrive. Start above the campus, spot the curved glass front of Saveetha Engineering College, then drop to eye level and walk through the doors. The tour runs in your browser with no app or account required.

**Try a first-day walkthrough.** Start on [Palm Avenue](https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=drive&mode=walk), follow the road toward the college and step into the lobby. Use **Explore grounds** to jump to a [classroom](https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=classroom), the [computer lab](https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=lab) or the [garden courtyard](https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=greyCourt).

## Two landmarks worth knowing

<table>
<tr>
<td width="50%" valign="top">
<a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=secFood&amp;mode=walk&amp;at=229.01,-353.33,247.03,2.15,-332.53"><img width="100%" src="https://github.com/user-attachments/assets/c1350ca6-daf8-406c-ac10-1162a714733b" alt="Rows of dining tables beneath the flared white roof of the Engineering Canteen model"></a>
<br><strong>Engineering Canteen</strong>
<p>Look for the white canopy at the end of the stone bench walk. Step beneath it to see the dining area from a student's perspective.</p>
<a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=secFood&amp;mode=walk">Walk into the canteen →</a>
</td>
<td width="50%" valign="top">
<a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=ring&amp;intro=0&amp;cam=22,53,197,3,10,41"><img width="100%" src="https://github.com/user-attachments/assets/6aeb7731-8be5-4cb6-b804-553ec837f095" alt="SIMATS University model seen above the fountain, with its curved white lattice facade and tower"></a>
<br><strong>SIMATS University</strong>
<p>The white lattice wraps around a central courtyard. Orbit the building to see how its C shape differs from the glass front of Engineering.</p>
<a href="https://saveetha-tour-third-9cfdeb7.vercel.app/?focus=ring&amp;intro=0">Fly over SIMATS →</a>
</td>
</tr>
</table>

## Help us get the details right

All three images show the 3D model. We’re building the Engineering campus first. Room positions, distances and some routes are still estimates. Use campus signs for directions on site.

One question students can help answer is **how do you reach the first-floor gallery from the garden courtyard?** We can see both places in reference footage. We still need to verify the turns and landings between them. For now, select **First-floor gallery** to visit it directly.

- **On campus?** Use the [14-stop photo guide](https://saveetha-tour-third-9cfdeb7.vercel.app/?walk=1) to record missing views where photography is permitted. Share approved images privately and keep them out of GitHub.
- **Found a mismatch?** [Check existing reports](https://github.com/Visalan-H/saveetha-campus-tour/issues) and describe the location, direction you faced and what you saw.
- **Want to build?** Choose a task from the [roadmap](ROADMAP.md), then [reserve it](CONTRIBUTING.md#reserve-one-task) before you start. Testing on a phone helps just as much as writing code.

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Orbit and zoom | Drag and scroll | Drag and pinch |
| Pan | Right-drag or Shift-drag | Slide two fingers |
| Go to ground level | Select **Walk here** or **Walk to entrance** | Tap the same button |
| Move and look | WASD or arrows to move, mouse to look | Drag on the left to move and on the right to look |
| Run or jump | Hold Shift to run, press Space to jump | Tap **Jump** |
| Return to the sky | Press V or select **Aerial view** | Tap **Aerial view** |

## Run it offline

[Download the standalone tour](https://raw.githubusercontent.com/Visalan-H/saveetha-campus-tour/main/index.html), save it as `index.html` and open it in a WebGL 2 browser such as Chrome or Edge. The scene and controls work offline. The browser generates the grass and paving textures from code.

<details>
<summary><strong>Build and test the project</strong></summary>

The project uses vanilla JavaScript, Three.js and esbuild. With Git, Node.js 22 and npm installed, run these commands from your projects folder.

```sh
git clone https://github.com/Visalan-H/saveetha-campus-tour.git
cd saveetha-campus-tour
npm ci
npm run build
npm test
npm run smoke
```

Open the rebuilt `index.html`. The smoke tests use Chrome or Edge and save captures under `tests/out/`. Set `CHROME` to the browser executable if needed. A simulated mobile viewport cannot establish performance on a real phone.

Read the [contributor guide](CONTRIBUTING.md) and [module map](AGENTS.md) before editing.

</details>

<details>
<summary><strong>Compare the model with authorized local references</strong></summary>

Open the repository's `index.html` from disk and press **R**. Select **Pick a spot in 3D** to match a surface to nearby references. **Compare model revisions** shows earlier views when the comparison files are available. These tools require your own authorized `local-references/` folder. The tour itself needs no archive.

The photo guide accepts an optional local pack. Notes and imported pictures stay in that browser. Export your notes and remove pictures after using a shared device.

</details>
