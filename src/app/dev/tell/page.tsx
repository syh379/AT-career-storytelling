import { notFound } from "next/navigation";
import TellFlow from "@/app/write/TellFlow";
import { shapeDev } from "./actions";

// Dev-only preview of the Tell flow, so speaking, typing and the shaped draft can be checked without signing in.
// "Load the example telling" fills in a fictional spoken account (Example). Publishing is turned off here.
export default function DevTell() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <main className="wide tellpage">
      <TellFlow fromId={null} fromQuote={null} fromTitle={null} shapeAction={shapeDev} preview />
    </main>
  );
}
