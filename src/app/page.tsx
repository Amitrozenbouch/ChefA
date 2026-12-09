export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-5xl font-extrabold tracking-tight">
        Chef<span className="text-brand">a</span>
      </h1>
      <p className="text-lg leading-relaxed text-ink/80">
        שפים פרטיים וחברות קייטרינג במקום אחד.
        <br />
        גוללים, מתאהבים, ופונים ישירות לשף.
      </p>
      <span className="rounded-full bg-brand px-6 py-3 text-base font-semibold text-white">
        בקרוב
      </span>
    </main>
  );
}
