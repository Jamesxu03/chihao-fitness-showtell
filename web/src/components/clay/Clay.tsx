import type { CSSProperties } from "react";

/**
 * The five clay icons from the Figma file ("Clay / Tonight", "Calories", "Protein", "Time",
 * "Cook"). Each is a stack of the file's own vector layers (public/clay/*.svg), placed with
 * the same insets as in the design, so one layer can move on its own: steam rises, the flame
 * flickers, the dumbbell lifts, the stopwatch hand turns, the hat puffs. The motion is CSS in
 * globals.css (transform and opacity only) and is off under prefers-reduced-motion.
 *
 * They are decoration: the words next to them say the same thing, so they are aria-hidden.
 * A parent with class `clay-host` replays an icon's motion when the pointer is over it.
 */
type Props = { size: number; className?: string; /** Delay of the arrival pop, in ms. */ delay?: number };

const box = (size: number, delay?: number): CSSProperties => ({ width: size, height: size, ...(delay ? ({ "--d": `${delay}ms` } as CSSProperties) : {}) });
/** One layer: `inset` is top, right, bottom, left, as percentages of the icon. */
const L = ({ name, inset, cls }: { name: string; inset: string; cls?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- tiny local vector layers; next/image adds nothing here
  <span className={cls} style={{ inset }}><img src={`/clay/${name}.svg`} alt="" draggable={false} /></span>
);

/** The pot: the app's mark, next to the page name. */
export function ClayPot({ size, className = "", delay }: Props) {
  return (
    <span aria-hidden className={`clay clay-pot ${className}`} style={box(size, delay)}>
      <L name="steam-puff" cls="steam" inset="7.49% 35.42% 75.26% 53.65%" />
      <L name="left-handle" inset="42.67% 68.75% 36.34% 9.29%" />
      <L name="right-handle" inset="43.54% 9.05% 35.42% 69.79%" />
      <L name="pot-body" inset="38.54% 21.88% 12.39% 21.88%" />
      <L name="lid" cls="lid" inset="27.88% 21.88% 41.41% 21.88%" />
      <L name="gold-knob" cls="knob" inset="18.75% 40.63% 64.58% 42.71%" />
    </span>
  );
}

/** Calories: a flame. */
export function ClayCalories({ size, className = "", delay }: Props) {
  return (
    <span aria-hidden className={`clay clay-flame ${className}`} style={box(size, delay)}>
      <L name="tangerine-flame" cls="outer" inset="9.21% 12.21% 7.29% 13.2%" />
      <L name="golden-inner-flame" cls="inner" inset="44.58% 29.08% 12.37% 34.21%" />
      <L name="detached-spark" cls="spark" inset="7.08% 12.5% 73.14% 73.79%" />
    </span>
  );
}

/** A layer drawn upright in the file and placed turned by 28 degrees: centre and size, in % of the icon. */
const Turned = ({ name, x, y, w, h }: { name: string; x: number; y: number; w: number; h: number }) => (
  // eslint-disable-next-line @next/next/no-img-element -- as above
  <span style={{ left: `${x - w / 2}%`, top: `${y - h / 2}%`, width: `${w}%`, height: `${h}%`, rotate: "-28deg" }}><img src={`/clay/${name}.svg`} alt="" draggable={false} /></span>
);

/** Protein: a dumbbell. */
export function ClayProtein({ size, className = "", delay }: Props) {
  return (
    <span aria-hidden className={`clay clay-dumbbell ${className}`} style={box(size, delay)}>
      <span className="grp">
        <Turned name="handle" x={50} y={50} w={58.33} h={18.75} />
        <Turned name="right-weight" x={71.62} y={38.51} w={36.46} h={47.92} />
        <Turned name="left-weight" x={28.39} y={61.49} w={36.46} h={47.92} />
      </span>
    </span>
  );
}

/** Time: a stopwatch. `on` turns the hand once (a card was picked). */
export function ClayTime({ size, className = "", delay, on = false }: Props & { on?: boolean }) {
  return (
    <span aria-hidden data-on={on ? "1" : undefined} className={`clay clay-time ${className}`} style={box(size, delay)}>
      <L name="crown" cls="crown" inset="5.11% 43.13% 70.83% 33.23%" />
      <L name="stopwatch-case" inset="13.82% 11.92% 3.4% 7.74%" />
      <L name="ivory-dial" inset="22.01% 20.1% 9.51% 14.89%" />
      <L name="indigo-hand" cls="hand" inset="33.84% 44.87% 36.12% 41.59%" />
    </span>
  );
}

/** Cook: a chef's hat. `on` keeps it bobbing (the dinner is being logged). */
export function ClayCook({ size, className = "", delay, on = false }: Props & { on?: boolean }) {
  return (
    <span aria-hidden data-on={on ? "1" : undefined} className={`clay clay-cook ${className}`} style={box(size, delay)}>
      <L name="toque-underside" inset="69.37% 25% 11.86% 26.04%" />
      <L name="toque-band" inset="49.61% 23.96% 16.01% 26.04%" />
      <L name="puffy-crown" cls="crown" inset="13.41% 12.81% 36.31% 13.09%" />
    </span>
  );
}
