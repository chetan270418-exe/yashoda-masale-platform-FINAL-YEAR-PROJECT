"use client";

import { ClipboardCheck, Factory, PackageCheck, Truck } from "lucide-react";
import { LineMask } from "@/components/motion/line-mask";
import { Reveal } from "@/components/motion/reveal";
import { ScrollHighlight } from "@/components/motion/scroll-highlight";

type Step = {
  index: string;
  title: string;
  body: string;
  icon: typeof Factory;
};

const STEPS: Step[] = [
  {
    index: "01",
    title: "Materials received",
    body: "Suppliers, raw materials and multi-line goods receipts are registered against the batch they will feed.",
    icon: Truck,
  },
  {
    index: "02",
    title: "Batch produced",
    body: "Production plans and stages record what happened to a batch, in which warehouse, and when.",
    icon: Factory,
  },
  {
    index: "03",
    title: "Quality decided",
    body: "Measured parameters, quality checks and the release decision are written to the batch before any stock exists.",
    icon: ClipboardCheck,
  },
  {
    index: "04",
    title: "Order fulfilled",
    body: "Reserved stock, invoices, packing, dispatch and delivery events are all written to the order.",
    icon: PackageCheck,
  },
];

/**
 * The manufacturing journey.
 *
 * Four checkpoints that light up as the section is scrolled. Every line
 * describes behaviour that already exists in the backend, so the section
 * documents the platform instead of inventing a company history.
 */
export function ProcessRail() {
  return (
    <section className="process" id="process">
      <div className="page-width process-inner">
        <Reveal className="process-heading" as="div">
          <span className="eyebrow">How a batch moves</span>
          <LineMask as="h2" lines={["Four checkpoints between", "the lot and your kitchen."]}/>
          <ScrollHighlight text="Every step below is recorded in SpiceChain. The trace you can open from a pack is assembled from these records, not typed in afterwards."/>
        </Reveal>

        <ol className="process-steps">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <Reveal as="li" key={step.index} className="process-step" delay={index * 0.12} y={34}>
                <span className="process-marker" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="process-index">{step.index}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
