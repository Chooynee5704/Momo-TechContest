import type { CSSProperties } from "react";

const channels = [
  { logo: "gmail.svg", tint: "warm" },
  { logo: "outlook.svg", tint: "blue" },
  { logo: "slack.svg", tint: "warm" },
  { logo: "whatsapp.svg", tint: "green" },
  { logo: "telegram.svg", tint: "blue" },
  { logo: "zalo.png", tint: "blue" },
  { logo: "discord.svg", tint: "blue" },
  { logo: "messenger.png", tint: "blue" },
  { logo: "teams.svg", tint: "blue" },
];
const rows = Array.from({ length: 12 }, (_, row) =>
  Array.from({ length: 7 }, (_, col) => channels[(col * 2 + row * 3) % channels.length]),
);

// The repeated sheets make each brick row loop seamlessly without client JS.
export function LoginMosaic({ variant = "login" }: { variant?: "login" | "hero" }) {
  const hero = variant === "hero";
  return (
    <>
      {!hero && <div className="inbox-cinema-light" />}
      <div className="login-brick-scene">
        <div className="login-brick-wall">
          {(hero ? rows.slice(0, 6) : rows).map((row, index) => (
            <div className="login-brick-row" key={index} style={{ "--row-offset": `${index % 2 ? -76 : 0}px`, "--row-duration": `${48 + index * 4}s` } as CSSProperties}>
              {[0, 1].map((copy) => (
                <div className="login-brick-sheet" key={copy}>
                  {row.map(({ logo, tint }, col) => (
                    <span key={col} className={`login-brick login-brick--${tint}`}>
                      <span className="login-brick-logo" style={{ backgroundImage: `url("/brands/${logo}")` }} />
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {!hero && <div className="inbox-cinema-vignette" />}
    </>
  );
}
