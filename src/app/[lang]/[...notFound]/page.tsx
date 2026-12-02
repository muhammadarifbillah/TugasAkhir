import { notFound } from "next/navigation";

/** URL apa pun di bawah /{lang} yang tidak cocok mendarat di sini agar 404 berheader yang tampil. */
export default function CatchAllNotFound() {
  notFound();
}
