import { memo, useEffect, useId, useMemo, useRef } from "react";
import type { CSSProperties } from "react";
import { compile, hex } from "../engine";
import type { Device, Profile } from "../model";
import { clock, get, input, useApp } from "../store";
import { full, generic, points, shape, tkl } from "./geometry";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const led = (i: number) =>
  ({ "--light": `var(--c${i},#555)` }) as CSSProperties;
const light = "var(--light)";
function Bolt({
  x,
  y,
  size,
  fill = light,
}: {
  x: number;
  y: number;
  size: number;
  fill?: string;
}) {
  return (
    <path
      d="M0 -19 -13 3 -3 3 -7 19 14 -5 4 -5 10 -19Z"
      transform={`translate(${x} ${y}) scale(${size / 38})`}
      fill={fill}
    />
  );
}
function Keyboard({ id, d }: { id: string; d: Device }) {
  const [w, h] = shape(d);
  return (
    <>
      <rect
        x="1"
        y="1"
        width={w - 2}
        height={h - 2}
        rx="10"
        fill={`url(#${id}metal)`}
        stroke="#55575a"
        strokeWidth="2"
      />
      <rect
        x="5"
        y="5"
        width={w - 10}
        height={h - 10}
        rx="7"
        fill="#0b0c0e"
        stroke="#09090a"
        strokeWidth="3"
      />
      <rect x="8" y="8" width={w - 16} height={h - 16} rx="4" fill="#1a1b1d" />
      <g opacity=".45" filter={`url(#${id}glow)`}>
        {(d.id === "sim-tkl" ? tkl : full).map(({ x, y, w, h }, i) => (
          <rect
            key={i}
            x={x + 2}
            y={y + 2}
            width={w - 4}
            height={h - 4}
            rx="3"
            fill={`var(--c${i})`}
          />
        ))}
      </g>
      {d.id !== "sim-tkl" && (
        <>
          <path fill="#111214" stroke="#38393c" d="M686 13H827V45H686Z" />
          {range(3).map((i) => (
            <rect
              key={i}
              x={704 + 17 * i}
              y="28"
              rx="1"
              width="9"
              height="3"
              fill={i === 0 ? "var(--c88)" : "#4b4c50"}
            />
          ))}
          <Bolt x={799} y={29} size={20} fill="var(--c92)" />
        </>
      )}
      {(d.id === "sim-tkl" ? tkl : full).map(({ x, y, w, h, name }, i) => (
        <g
          key={i}
          data-led={i}
          transform={`translate(${x} ${y})`}
          style={led(i)}
        >
          <rect width={w + 1} height={h + 1} rx="4" fill={light} />
          <rect
            x=".9"
            y=".8"
            width={w - 0.8}
            height={h - 1}
            rx="3"
            fill={`url(#${id}cap)`}
          />
          <rect
            x="3.2"
            y="1.8"
            rx="2.5"
            width={w - 5.4}
            height={h - 6.6}
            fill={`url(#${id}face)`}
            stroke="#494b50"
            strokeWidth=".55"
          />
          <path
            d={`M4 ${h - 1}h${w - 7}`}
            stroke={light}
            strokeWidth="1.6"
            opacity=".8"
          />
          <text
            x={(w + 1) / 2}
            y={h / 2 + (name.length > 2 ? 2 : 3)}
            textAnchor="middle"
            fontSize={name.length > 2 ? 10 : name.length === 1 ? 14 : 11}
            fontWeight="650"
            fill={light}
          >
            {name}
          </text>
          <title>{name}</title>
        </g>
      ))}
    </>
  );
}
function Mouse({ id }: { id: string }) {
  const body =
    "M76 3C123 3 138 25 139 65C140 99 153 135 148 180C144 232 116 248 76 249C36 248 8 232 4 180C-1 135 12 99 13 65C14 25 29 3 76 3Z";
  return (
    <>
      <path
        d={body}
        fill={`url(#${id}metal)`}
        stroke="#505155"
        strokeWidth="2"
      />
      <path d={body} transform="translate(3 3) scale(.96 .97)" fill="#090a0b" />
      {range(16).map((i) => (
        <g key={i} style={led(i + 2)} data-led={i + 2}>
          <ellipse
            cx="76"
            cy="158"
            rx="67"
            ry="84"
            transform="translate(152 0) scale(-1 1)"
            pathLength="32"
            fill="none"
            stroke={light}
            strokeDasharray="1.03 31"
            strokeDashoffset={-i}
            strokeWidth="5"
          />
        </g>
      ))}
      <path
        d={body}
        transform="translate(11 3) scale(.855 .93)"
        fill={`url(#${id}round)`}
        stroke="#383b3d"
        strokeWidth="1"
      />
      <path
        d="M74 6Q27 4 20 48L17 96Q48 95 63 108L66 38L74 31ZM78 6Q125 4 132 48L135 96Q104 95 89 108L86 38L78 31Z"
        fill={`url(#${id}metal)`}
        stroke="#070809"
        strokeWidth="2.5"
      />
      <path
        d="M76 4V34 M18 97Q41 96 61 108H91Q111 96 134 97"
        fill="none"
        stroke="#0a0b0c"
        strokeWidth="3"
      />
      <rect x="65" y="26" width="22" height="53" rx="10" fill="#060607" />
      <g data-led="0" style={led(0)}>
        <rect x="68" y="30" width="16" height="44" rx="7" fill={light} />
        <rect x="71" y="29" width="10" height="45" rx="3" fill="#151617" />
        {range(10).map((i) => (
          <path
            key={i}
            d={`M72 ${34 + i * 4}h8`}
            stroke="#56575a"
            strokeWidth="1.8"
          />
        ))}
      </g>
      <rect
        x="70"
        y="84"
        width="12"
        height="18"
        rx="4"
        fill="#141517"
        stroke="#55565a"
      />
      <path
        d="M10 82 6 106M5 112 3 135"
        stroke="#535457"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g data-led="1" style={led(1)}>
        <g filter={`url(#${id}glow)`}>
          <Bolt x={76} y={175} size={38} />
        </g>
        <Bolt x={76} y={175} size={34} />
      </g>
    </>
  );
}
function Fan({ id, offset = 0 }: { id: string; offset?: number }) {
  return (
    <g transform={`translate(${offset + 111} 111)`}>
      <path
        d="M-106 -90L-90 -106H90L106 -90V90L90 106H-90L-106 90Z"
        fill={`url(#${id}metal)`}
        stroke="#55585b"
        strokeWidth="2"
      />
      {range(4).map((i) => (
        <g key={i} transform={`rotate(${i * 90})`}>
          <path
            d="M-105 -55V-95L-95 -105H-55L-55 -98L-98 -55Z"
            fill="#111214"
            stroke="#414345"
          />
          <circle
            cx="-91"
            cy="-91"
            r="8"
            fill="#060709"
            stroke="#494a4c"
            strokeWidth="2"
          />
          <circle cx="-91" cy="-91" r="4" fill="#2e3033" />
        </g>
      ))}
      <circle r="100" fill="#08090b" stroke="#121315" strokeWidth="3" />
      <circle r="91" fill={`url(#${id}round)`} />
      {range(9).map((i) => (
        <g transform={`rotate(${i * 40})`} key={i}>
          <path
            d="M-12 -19 Q-54 -58 -22 -85Q1 -91 25 -81Q-15 -71 6 -23Z"
            fill={`url(#${id}blade)`}
            stroke="#494b50"
            strokeWidth=".9"
          />
          <path
            d="M-12 -24Q-46 -54 -23 -82L0 -84Q-32 -67 -12 -24"
            fill="#92959c"
            opacity=".15"
          />
          <path
            d="M-19 -82Q-1 -89 25 -81Q-1 -75 -8 -60Z"
            fill={`var(--c${(i * 4) % 32})`}
            opacity=".2"
          />
        </g>
      ))}
      <g transform="rotate(-90)">
        {range(32).map((i) => (
          <g
            key={i}
            data-led={i}
            style={led(i)}
            transform={`rotate(${11.25 * i})`}
          >
            <path
              d="M92 -9.5 Q94 0 92 9.5"
              fill="none"
              stroke={light}
              strokeWidth="20"
              opacity=".24"
            />
            <path
              d="M92 -9.6 Q93 0 92 9.6"
              fill="none"
              stroke={light}
              strokeWidth="9"
            />
            <path
              d="M93 -9.6 Q94 0 93 9.6"
              fill="none"
              stroke="#fff"
              strokeWidth="2.6"
              opacity=".46"
            />
            <path
              d="M29 -3.3Q30 0 29 3.3"
              stroke={light}
              fill="none"
              strokeWidth="3"
            />
          </g>
        ))}
      </g>
      <circle
        r="26"
        fill={`url(#${id}round)`}
        stroke="#090a0b"
        strokeWidth="3"
      />
      <circle r="22" fill="#17181b" stroke="#36383a" />
      <Bolt x={0} y={0} size={26} fill="#c1c4c5" />
    </g>
  );
}
function Memory({ id }: { id: string }) {
  return range(2).map((n) => (
    <g transform={`translate(${n * 78 + 6} 1)`} key={n}>
      <path
        d="M5 1H58L66 10V223L58 233H5L0 221V10Z"
        fill={`url(#${id}metal)`}
        stroke="#515355"
        strokeWidth="2"
      />
      {range(12).map((i) => (
        <g key={i} data-led={i + 12 * n} style={led(i + 12 * n)}>
          <rect x="15" y={9 + i * 18} width="36" height="19" fill={light} />
          <rect
            x="24"
            y={9 + i * 18}
            width="17"
            height="19"
            fill="white"
            opacity=".23"
          />
          <path
            d={`M4 ${20 + i * 18} l15 -8 M62 ${20 + i * 18}l-15 -8`}
            stroke="#111214"
            strokeWidth="6"
          />
        </g>
      ))}
      <path d="M4 87L61 99V146L4 134Z" fill="#191a1d" stroke="#4a4b50" />
      <Bolt x={33} y={116} size={24} fill="#ccc" />
    </g>
  ));
}
function Other({ id, d }: { id: string; d: Device }) {
  const [w, h] = shape(d);
  if (d.kind === "headset")
    return (
      <>
        <path
          d="M34 195V140A116 116 0 0 1 266 140V195"
          fill="none"
          stroke="#37393c"
          strokeWidth="34"
        />
        {[0, 1].map((i) => (
          <g
            key={i}
            transform={`translate(${i ? 212 : 16},145)`}
            style={led(i)}
            data-led={i}
          >
            <rect
              width="72"
              height="136"
              rx="30"
              fill={`url(#${id}metal)`}
              stroke="#101112"
              strokeWidth="6"
            />
            <rect
              x="10"
              y="15"
              width="52"
              height="106"
              rx="24"
              stroke={light}
              strokeWidth="5"
              fill="none"
            />
            <Bolt x={36} y={68} size={36} />
          </g>
        ))}
      </>
    );
  return (
    <>
      <rect
        x="2"
        y="2"
        width={w - 4}
        height={h - 4}
        rx="8"
        fill={`url(#${id}metal)`}
        stroke="#555"
        strokeWidth="2"
      />
      {d.kind === "board" ? (
        <>
          {range(4).map((i) => (
            <rect
              key={i}
              x={190 + i * 17}
              y="24"
              width="10"
              height="135"
              stroke="#555"
              fill="#111"
            />
          ))}
          <rect
            x="72"
            y="50"
            width="88"
            height="88"
            fill="#75777b"
            stroke="#16181b"
            strokeWidth="14"
          />
          {range(3).map((i) => (
            <rect
              key={i}
              x="25"
              y={184 + i * 34}
              width="155"
              height="11"
              fill="#111"
              stroke="#575757"
            />
          ))}
          <path d="M18 16H52V154H18Z M203 201H280V270H203Z" fill="#09090a" />
          <path
            data-led="0"
            d="M25 30V140"
            stroke="var(--c0)"
            strokeWidth="6"
          />
          <path
            data-led="1"
            d="M210 210L267 258"
            stroke="var(--c1)"
            strokeWidth="6"
          />
        </>
      ) : d.kind === "cooler" ? (
        <>
          <text x="225" y="86" fill="#ddd" textAnchor="middle" fontSize="18">
            USB · PWM / ARGB
          </text>
          {[0, 1].map((i) => (
            <g
              key={i}
              transform={`translate(${42 + i * 200} 120)`}
              data-led={i}
              style={led(i)}
            >
              <rect
                width="160"
                height="54"
                fill="#08090a"
                stroke={light}
                strokeWidth="4"
              />
              <text
                x="80"
                y="34"
                fill={light}
                textAnchor="middle"
                fontSize="18"
              >
                Channel {i ? "B" : "A"}
              </text>
            </g>
          ))}
        </>
      ) : (
        <>
          {d.kind === "gpu" &&
            range(3).map((i) => (
              <g key={i} transform={`translate(${80 + i * 145} 127)`}>
                <circle r="65" fill="#111" />
                {range(9).map((j) => (
                  <path
                    key={j}
                    transform={`rotate(${j * 40})`}
                    fill="#45474b"
                    d="M0 0Q-50 -48 0 -60L12 -55Q-15 -45 0 0"
                  />
                ))}
                <circle r="16" fill="#222" />
              </g>
            ))}
          {d.leds.map((_, i) => (
            <rect
              key={i}
              data-led={i}
              x={10 + (i * (w - 20)) / d.leds.length}
              y="8"
              width={(w - 20) / d.leds.length - 3}
              height="22"
              rx="3"
              fill={`var(--c${i})`}
            />
          ))}
        </>
      )}
    </>
  );
}
function Drawing({ d, id }: { d: Device; id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id + "metal"} x2="0.35" y2="1">
          <stop stopColor="#434549" />
          <stop offset=".5" stopColor="#26282b" />
          <stop offset="1" stopColor="#141517" />
        </linearGradient>
        <linearGradient id={id + "cap"} x2="0" y2="1">
          <stop stopColor="#414348" />
          <stop offset=".27" stopColor="#17181b" />
          <stop offset="1" stopColor="#06070a" />
        </linearGradient>
        <linearGradient id={id + "face"} x2="0" y2="1">
          <stop stopColor="#292a2e" />
          <stop offset="1" stopColor="#131418" />
        </linearGradient>
        <radialGradient id={id + "round"} cx=".44" cy=".34" r=".69">
          <stop stopColor="#3a3d41" />
          <stop offset=".56" stopColor="#252629" />
          <stop offset="1" stopColor="#090a0b" />
        </radialGradient>
        <linearGradient id={id + "blade"} x2="1" y2=".4">
          <stop stopColor="#17181b" />
          <stop offset=".4" stopColor="#404348" />
          <stop offset="1" stopColor="#111215" />
        </linearGradient>
        <filter id={id + "glow"} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      {generic(d) ? (
        <>
          <rect
            x="1"
            y="1"
            width="538"
            height="228"
            rx="10"
            fill="#1c1d20"
            stroke="#48494b"
          />
          {points(d).map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={Math.min(18, 143 / Math.sqrt(d.leds.length))}
              fill={`var(--c${i})`}
              data-led={i}
            >
              <title>{d.leds[i]}</title>
            </circle>
          ))}
          {!d.leds.length && (
            <text x="270" y="120" textAnchor="middle" fill="#ccc">
              No addressable LEDs reported
            </text>
          )}
        </>
      ) : d.kind === "keyboard" ? (
        <Keyboard id={id} d={d} />
      ) : d.kind === "mouse" ? (
        <Mouse id={id} />
      ) : d.kind === "hub" ? (
        range(3).map((i) => <Fan key={i} id={id} offset={242 * i} />)
      ) : d.kind === "memory" ? (
        <Memory id={id} />
      ) : (
        <Other id={id} d={d} />
      )}
    </>
  );
}
const Art = memo(Drawing);
export const Hardware = memo(function Hardware({
  d,
  p,
  index = 0,
  selected,
}: {
  d: Device;
  p: Profile;
  index?: number;
  selected?: number[];
}) {
  const id = "lo" + useId().replace(/\W/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const [w, h] = shape(d);
  const run = useApp((s) => s.playing),
    fps = useApp((s) => s.prefs.fps);
  const render = useMemo(() => compile(p, d, index), [d, p, index]);
  useEffect(() => {
    const svg = ref.current!;
    const paint = () => {
      if (document.hidden) return;
      const colors = render(input());
      svg.style.cssText = colors.map((c, i) => `--c${i}:${hex(c)}`).join(";");
    };
    paint();
    const animated =
      run &&
      p.layers.some(
        (l) => l.show && !["Gradient", "Static"].includes(l.effect),
      );
    if (animated) {
      const timer = setInterval(paint, 1000 / fps);
      return () => clearInterval(timer);
    }
  }, [render, run, fps, p]);
  useEffect(() => {
    ref.current
      ?.querySelectorAll("[data-led]")
      .forEach((el) =>
        el.classList.toggle(
          "lit",
          !!selected?.includes(Number(el.getAttribute("data-led"))),
        ),
      );
  }, [selected, d]);
  return (
    <svg
      role="img"
      aria-label={d.name}
      className="hardware"
      ref={ref}
      viewBox={`0 0 ${w} ${h}`}
      onPointerDown={(e) => {
        const el = (e.target as Element).closest("[data-led]");
        if (el && get().playing)
          clock.hit = {
            id: d.id,
            index: Number(el.getAttribute("data-led")),
            time: clock.time,
          };
      }}
    >
      <Art d={d} id={id} />
    </svg>
  );
});
