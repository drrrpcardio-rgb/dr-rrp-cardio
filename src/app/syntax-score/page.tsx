import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/ui/PageHero";
import { Button } from "@/components/ui/Button";
import { SyntaxTool } from "@/components/syntax/SyntaxTool";
import { brand } from "@/lib/site-data";

const description = `RRP Cardio SYNTAX Score: a free SYNTAX score I calculator from ${brand.name}. tap the lesions on a coronary diagram, get the score with a line-by-line breakdown, a draft coronary angiogram report and a plain-language page for the patient. Runs in your browser; nothing is uploaded.`;

export const metadata: Metadata = {
  title: "RRP Cardio SYNTAX Score",
  description,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "RRP Cardio SYNTAX Score",
  applicationCategory: "MedicalApplication",
  operatingSystem: "Any (web browser)",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  description,
  provider: { "@type": "Organization", name: brand.name },
  featureList: ["SYNTAX score I with breakdown", "Right and left dominance", "Draft coronary angiogram report", "Printable patient explanation"],
};

export default function SyntaxScorePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        eyebrow="Cath lab tool"
        title="RRP Cardio SYNTAX Score"
        description="Tap the lesions on the coronary diagram and get the SYNTAX score as you go, with a draft angiogram report and a simple explanation for the patient."
      >
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="#tool" variant="gold" size="lg">
            Open the calculator
          </Button>
          <Button href="/cath-lab" variant="gold" size="lg">
            Cath lab simulator
          </Button>
        </div>
      </PageHero>

      <section id="tool" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-8 sm:py-14">
        <SyntaxTool />

        <div className="mx-auto mt-14 max-w-3xl space-y-3 text-sm leading-relaxed text-ink-soft">
          <h2 className="font-heading text-xl font-semibold text-royal-950">How to use RRP Cardio SYNTAX Score</h2>
          <p>
            Set the dominance first, because it changes the segment weights. Then tap the diseased segment on the diagram: a lesion is added
            there and its details open on the right. Tap neighbouring segments to extend a lesion that runs across segments, then choose the
            diameter stenosis and tick any adverse features: total occlusion details, bifurcation (Medina), trifurcation, aorto-ostial
            location, tortuosity, length, calcification and thrombus. Switch to <strong>Diffuse / small vessel</strong> to mark diffusely
            diseased segments.
          </p>
          <p>
            The score updates as you go. <strong>Score</strong> shows every point and where it came from, <strong>Report</strong> drafts the
            angiogram report vessel by vessel for you to edit, copy or print, and <strong>For the patient</strong> turns the findings into
            plain language with a picture you can print. The case is kept in this browser only and is not sent anywhere. For a step-by-step
            explanation of the procedure itself, share{" "}
            <Link href="/inside-your-heart/" className="font-semibold text-royal-700 underline-offset-2 hover:underline">
              Inside Your Heart
            </Link>{" "}
            with your patients.
          </p>
          <h2 className="pt-4 font-heading text-xl font-semibold text-royal-950">What the SYNTAX score means</h2>
          <p>
            The SYNTAX score grades the anatomical complexity of coronary artery disease. Scores of 0–22 are low, 23–32 intermediate and 33 or
            more high. It was developed in the SYNTAX trial of PCI against bypass surgery, and guidelines use it in heart team discussions of
            left main and multivessel disease, alongside the clinical picture and surgical risk.
          </p>
        </div>

        <p className="mt-10 text-center text-xs text-royal-700">
          For qualified clinicians and for education. The tool does not read angiograms: the score is only as good as the findings entered.
          Check every score and report before clinical use.
        </p>
      </section>
    </>
  );
}
