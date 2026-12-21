import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "MNTA — Game and Software Studio, Surabaya";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function getWhiteLogoDataUri(): string | null {
  try {
    const logoPath = path.join(process.cwd(), "public", "brand", "mnta-logo-white.png");
    const buffer = fs.readFileSync(logoPath);
    return `data:image/png;base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export default function OpenGraphImage() {
  const logoUri = getWhiteLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#08122b",
          color: "#fafafa",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "80px",
          gap: "32px",
        }}
      >
        {logoUri && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUri}
            alt="MNTA"
            width={360}
            height={186}
            style={{ objectFit: "contain" }}
          />
        )}
        <div
          style={{
            fontSize: 22,
            letterSpacing: "0.08em",
            color: "#d4d4d4",
            textTransform: "uppercase",
          }}
        >
          Game and Software Studio, Surabaya
        </div>
      </div>
    ),
    { ...size },
  );
}
