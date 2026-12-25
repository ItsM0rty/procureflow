import type { ReactNode } from "react";
import { count, money } from "@/lib/money";
import type { Side, Story } from "@/lib/story";
import type { CaseDocs } from "@/lib/types";
import { Icon } from "./icon";

const WIDTH = 500;

/** Draws n items to scale. `of` sets the size of the field, so every card shares one scale. */
function Field({ id, n, of, round, wrong }: { id: string; n: number; of: number; round: boolean; wrong: boolean }) {
  const cols = of >= 500 ? 50 : Math.min(of, 24);
  const pitch = Number((WIDTH / cols).toFixed(3));
  const c = pitch / 2;
  const r = pitch * 0.42;
  const hex = [0, 1, 2, 3, 4, 5].map((i) => `${(c + r * Math.sin((i * Math.PI) / 3)).toFixed(2)},${(c - r * Math.cos((i * Math.PI) / 3)).toFixed(2)}`).join(" ");
  const mark = (fill: string) => (round ? <circle cx={c} cy={c} r={(r * 0.92).toFixed(2)} fill={fill} /> : <polygon points={hex} fill={fill} />);
  const rows = (k: number, fill: string) => (
    <>
      <rect width={WIDTH} height={(Math.floor(k / cols) * pitch).toFixed(2)} fill={fill} />
      <rect y={(Math.floor(k / cols) * pitch).toFixed(2)} width={((k % cols) * pitch).toFixed(2)} height={pitch} fill={fill} />
    </>
  );
  return (
    <svg viewBox={`0 0 ${WIDTH} ${(Math.ceil(of / cols) * pitch).toFixed(2)}`} className="block w-full" aria-hidden>
      <defs>
        <pattern id={`${id}-on`} width={pitch} height={pitch} patternUnits="userSpaceOnUse">{mark(wrong ? "var(--color-flag)" : "var(--color-petrol)")}</pattern>
        <pattern id={`${id}-off`} width={pitch} height={pitch} patternUnits="userSpaceOnUse">{mark("var(--color-line)")}</pattern>
      </defs>
      {of > n && rows(of, `url(#${id}-off)`)}
      {rows(n, `url(#${id}-on)`)}
    </svg>
  );
}

function Blocks({ qty, each, expected, printed, extra = false }: { qty: number; each: string; expected: number; printed: number; extra?: boolean }) {
  const over = printed - expected;
  const scale = printed / 100;
  return (
    <div className="flex h-24 gap-[3px] text-white" aria-hidden>
      {Array.from({ length: qty }, (_, i) => (
        <span key={i} style={{ width: `${expected / qty / scale}%` }} className="grid place-items-center bg-petrol text-sm font-semibold md:max-lg:text-[11px]">
          {each}
        </span>
      ))}
      {extra && over > 0 && <span style={{ width: `${over / scale}%` }} className="bg-flag" />}
    </div>
  );
}

interface CardProps {
  title: string;
  formal: string;
  line?: Side["line"];
  big: string;
  price?: string;
  wrong?: string;
  children?: ReactNode;
}

/** One moment in the order: the words on the paper, then what they come to. */
function Card({ title, formal, line, big, price, wrong, children }: CardProps) {
  return (
    <li className="relative flex flex-col bg-white text-ink">
      <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
        <h2 className="text-lg font-bold whitespace-nowrap">{title}</h2>
        <span className="text-sm text-body">{formal}</span>
      </div>
      <p className="mt-2 min-h-6 px-5 font-paper text-[15px]/6 md:max-lg:min-h-14 md:max-lg:text-[13px]/7">
        {line && (
          <>
            {line[0]}
            {line[1] && <mark className="bg-canary px-1 py-0.5 text-ink">{line[1]}</mark>}
            {line[2]}
          </>
        )}
      </p>
      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 px-5">
        <span className={`wide text-2xl font-bold md:max-lg:text-xl ${wrong ? "text-flag" : ""}`}>{big}</span>
        {price && <span className="text-lg font-semibold tabular-nums">{price}</span>}
      </p>
      <div className="grow px-5 pt-3 pb-5">{children}</div>
      {wrong && <p className="bg-flag px-5 py-2.5 text-lg font-bold text-white">{wrong}</p>}
      <span aria-hidden className="absolute top-1/2 -right-[1.65rem] z-1 lg:-right-7 hidden size-9 -translate-y-1/2 place-items-center bg-canary text-ink md:grid">
        <Icon name="next" className="size-5" />
      </span>
    </li>
  );
}

/** What happened, before anything about how it was found. */
export function Hero({ story, info }: { story: Story; info: CaseDocs }) {
  const things = (n: number) => `${count(n)} ${info.noun}`;
  return (
    <section className="mx-auto max-w-[84rem] px-4 pt-8 pb-12 sm:px-6 sm:pt-10" aria-label="What happened">
      <div aria-live="polite">
        <h1 className="wide text-[2rem]/[1.08] font-bold text-balance sm:text-5xl/[1.05]">{story.title}</h1>
        <p className="mt-3 text-lg text-white/85 sm:text-xl">{story.detail}</p>
      </div>
      <ol className="mt-8 grid gap-3 md:grid-cols-3 md:gap-4 lg:gap-5 max-md:[&>li:first-child_svg]:hidden [&>li:last-child>span:last-child]:hidden">
        {story.kind === "count" ? (
          <CountCards story={story} things={things} />
        ) : (
          <>
            <Card title="You asked for" formal="RFQ" line={story.asked.line} big={things(story.asked.n)}>
              <Field id="a" n={story.asked.n} of={story.asked.n} round wrong={false} />
            </Card>
            <Card title="Should cost" formal="By code" big={money(story.expected)}>
              <Blocks qty={story.qty} each={story.each} expected={story.expected} printed={story.printed} />
            </Card>
            <Card title="They charged" formal="Invoice" line={story.billed.line} big={money(story.printed)} wrong={`${money(story.printed - story.expected)} too much`}>
              <Blocks qty={story.qty} each={story.each} expected={story.expected} printed={story.printed} extra />
            </Card>
          </>
        )}
      </ol>
    </section>
  );
}

function CountCards({ story, things }: { story: Extract<Story, { kind: "count" }>; things: (n: number) => string }) {
  const of = Math.max(story.asked.n, story.offered.n, story.billed.n);
  const short = story.offered.n - story.billed.n;
  const cards = [
    { id: "a", title: "You asked for", formal: "RFQ", side: story.asked },
    { id: "o", title: "They offered", formal: "Quote", side: story.offered },
    { id: "b", title: "They billed", formal: "Invoice", side: story.billed, wrong: short ? `${count(Math.abs(short))} units ${short > 0 ? "missing" : "extra"}` : undefined },
  ];
  return cards.map(({ id, title, formal, side, wrong }) => (
    <Card key={id} title={title} formal={formal} line={side.line} big={things(side.n)} price={side.price} wrong={wrong}>
      <Field id={id} n={side.n} of={of} round={story.round} wrong={Boolean(wrong)} />
    </Card>
  ));
}
