"use client";

import {
  Dish,
  Exploded,
  Loupe,
  Padlock,
  Plug,
  Slow,
  Vault,
} from "@lucasmarkes/hairline/react";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import type { DesignName, ErrorInfo, FigureName } from "@/lib/errors";
import { Brush, Marked } from "./Brush";
import { Doodle } from "./Doodle";
import styles from "./designs.module.css";

const ACCENT = "#cdff41";

type FigureProps = { style?: CSSProperties; label?: string; theme?: "light"; play?: boolean; intensity?: number };

/** The hairline drawings the designs use. */
const FIGURES: Record<FigureName, ComponentType<FigureProps>> = { Padlock, Vault, Loupe, Slow, Exploded, Plug, Dish };

export type DesignProps = { info: ErrorInfo; actions: ReactNode };

function Drawing({ info, width }: { info: ErrorInfo; width: string }) {
  if (!info.figure) return null;
  const Figure = FIGURES[info.figure];
  return <Figure style={{ width }} label={info.figureLabel} theme="light" play />;
}

function Eyebrow({ info }: { info: ErrorInfo }) {
  return (
    <p className={styles.eyebrow}>
      <span>{info.code}</span> {info.label}
    </p>
  );
}

/** The title in three pieces, so a design can put its own mark on the middle one. */
function pieces(info: ErrorInfo) {
  const at = info.title.indexOf(info.mark);
  return [info.title.slice(0, at), info.mark, info.title.slice(at + info.mark.length)] as const;
}

/* 400: a page of ruled paper, the wrong part crossed out. Type and one brush, nothing else. */
function Ruled({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.ruled}>
      <Eyebrow info={info} />
      <h1 className={styles.ruledTitle}>
        {a}
        <Marked kind="strike" brush="dry" seed={3} delay={0.5}>
          {m}
        </Marked>
        {b}
      </h1>
      <p className={styles.text}>{info.text}</p>
      {actions}
    </div>
  );
}

/* 401: the padlock inside a ring painted round it with a wet brush, and a daub behind the word that matters. */
function Keyhole({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.keyhole}>
      <div className={styles.ringWrap}>
        <Drawing info={info} width="100%" />
        <Brush kind="ring" brush="wet" seed={5} delay={0.2} duration={1.6} />
        <span className={styles.keyDoodle}>
          <Doodle name={info.icons[0]} delay={1.2} />
        </span>
      </div>
      <Eyebrow info={info} />
      <h1 className={styles.centerTitle}>
        {a}
        <Marked kind="daub" brush="wet" color={ACCENT} seed={2} delay={1}>
          {m}
        </Marked>
        {b}
      </h1>
      <p className={styles.text}>{info.text}</p>
      {actions}
    </div>
  );
}

/* 403: the code stamped crooked inside a painted frame, like a rubber stamp that says no. */
function Stamp({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.stamp}>
      <div className={styles.stampPlate}>
        <span className={styles.stampNumber}>{info.code}</span>
        <span className={styles.stampLabel}>{info.label}</span>
        <Brush kind="frame" brush="dry" seed={11} delay={0.2} duration={1.1} />
      </div>
      <div className={styles.stampBody}>
        <h1 className={styles.leftTitle}>
          {a}
          <Marked kind="swipe" brush="paint" color={ACCENT} seed={6} delay={1}>
            {m}
          </Marked>
          {b}
        </h1>
        <p className={styles.text}>{info.text}</p>
        {actions}
        <div className={styles.stampVault}>
          <Drawing info={info} width="100%" />
        </div>
      </div>
    </div>
  );
}

/* 404: a huge hollow number on empty paper, a loupe over it, and the words wiped clean with a swipe. */
function Void({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.void}>
      <span className={styles.hollow} aria-hidden="true">
        {info.code}
      </span>
      <div className={styles.voidFigure}>
        <Drawing info={info} width="100%" />
        <span className={styles.ghost}>
          <Doodle name={info.icons[0]} delay={1} />
        </span>
      </div>
      <div className={styles.voidBody}>
        <Eyebrow info={info} />
        <h1 className={styles.centerTitle}>
          {a}
          <Marked kind="swipe" brush="paint" color={ACCENT} seed={4} delay={0.7}>
            {m}
          </Marked>
          {b}
        </h1>
        <p className={styles.text}>{info.text}</p>
        {actions}
      </div>
    </div>
  );
}

/* 408: it takes so long that the brush is still being dragged across the page. */
function Trail({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.trail}>
      <div className={styles.trailMain}>
        <div className={styles.trailWords}>
          <Eyebrow info={info} />
          <h1 className={styles.hugeTitle}>
            {a}
            <Marked kind="underline" brush="dry" seed={8} delay={0.6}>
              {m}
            </Marked>
            {b}
          </h1>
          <p className={styles.text}>{info.text}</p>
          {actions}
        </div>
        <div className={styles.trailFigure}>
          <Drawing info={info} width="100%" />
        </div>
      </div>
      <div className={styles.rail}>
        <Brush kind="swipe" brush="paint" color={ACCENT} seed={13} delay={0.3} duration={5} />
      </div>
    </div>
  );
}

/* 429: the same number over and over, fading out above the one that is real. */
function Echo({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.echo}>
      <div className={styles.echoRows} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} data-row={i}>
            {`${info.code} ${info.code} ${info.code}`}
          </span>
        ))}
      </div>
      <div className={styles.echoBody}>
        <Eyebrow info={info} />
        <h1 className={styles.centerTitle}>
          {a}
          <Marked kind="swipe" brush="paint" color={ACCENT} seed={15} delay={0.4}>
            {m}
          </Marked>
          {b}
        </h1>
        <p className={styles.text}>{info.text}</p>
        {actions}
      </div>
    </div>
  );
}

/* 500: the page in pieces: an app window taken apart, the words thrown about, the number slashed through. */
function Shards({ info, actions }: DesignProps) {
  const words = info.title.split(" ");
  return (
    <div className={styles.shards}>
      <div className={styles.shardsFigure}>
        <Drawing info={info} width="100%" />
        <span className={styles.warn}>
          <Doodle name={info.icons[0]} delay={0.6} />
        </span>
        <span className={styles.bolt}>
          <Doodle name={info.icons[1]} delay={0.9} />
        </span>
      </div>
      <p className={styles.shardsCode}>
        <Marked kind="strike" brush="paint" color={ACCENT} seed={21} delay={0.5} duration={0.7}>
          {info.code}
        </Marked>
        <span className={styles.shardsLabel}>{info.label}</span>
      </p>
      <h1 className={styles.shardsTitle}>
        {words.map((w, i) => (
          <span key={i} data-w={i % 4}>
            {w}
          </span>
        ))}
      </h1>
      <p className={styles.text}>{info.text}</p>
      {actions}
    </div>
  );
}

/* 502: the plug, and a line that runs out toward the page with a piece missing: the connection that dropped. */
function Cable({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.cable}>
      <div className={styles.cableRow}>
        <div className={styles.cablePlug}>
          <Drawing info={info} width="100%" />
        </div>
        <div className={styles.cableLine}>
          <Brush kind="cut" brush="paint" seed={31} delay={0.4} duration={1.8} />
        </div>
      </div>
      <Eyebrow info={info} />
      <h1 className={styles.hugeTitle}>
        {a}
        <Marked kind="underline" brush="wet" seed={9} delay={1.2}>
          {m}
        </Marked>
        {b}
      </h1>
      <p className={styles.text}>{info.text}</p>
      {actions}
    </div>
  );
}

/* 503: only type, and a brush that paints itself in and wipes away again, for ever: waiting. */
function Wait({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.wait}>
      <Eyebrow info={info} />
      <h1 className={styles.waitTitle}>
        {a}
        <Marked kind="swipe" brush="paint" color={ACCENT} seed={17} loop>
          {m}
        </Marked>
        {b}
      </h1>
      <p className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </p>
      <p className={styles.text}>{info.text}</p>
      {actions}
    </div>
  );
}

/* 504: the dish sends out waves of paint, and nothing comes back. */
function Signal({ info, actions }: DesignProps) {
  const [a, m, b] = pieces(info);
  return (
    <div className={styles.signal}>
      <div className={styles.signalFigure}>
        <Drawing info={info} width="100%" />
        <div className={styles.waves}>
          <Brush kind="arcs" brush="paint" seed={5} loop delay={0.2} />
        </div>
      </div>
      <div className={styles.signalBody}>
        <Eyebrow info={info} />
        <h1 className={styles.leftTitle}>
          {a}
          <Marked kind="ring" brush="wet" seed={41} delay={0.8} duration={1.4}>
            {m}
          </Marked>
          {b}
        </h1>
        <p className={styles.text}>{info.text}</p>
        {actions}
      </div>
    </div>
  );
}

export const DESIGNS: Record<DesignName, ComponentType<DesignProps>> = {
  ruled: Ruled,
  keyhole: Keyhole,
  stamp: Stamp,
  void: Void,
  trail: Trail,
  echo: Echo,
  shards: Shards,
  cable: Cable,
  wait: Wait,
  signal: Signal,
};
