import type { Metadata } from "next";
import { TraceLookup } from "@/components/trace-lookup";
export const metadata: Metadata = { title: "Trace a batch" };
export default function TracePage() { return <TraceLookup/>; }
