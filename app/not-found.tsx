import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p>
        That page doesn't exist, or it was removed. <Link href="/">Back to your pets</Link>
      </p>
    </>
  );
}
