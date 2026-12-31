export default function PassportNotFound() {
  return (
    <main className="mx-auto flex max-w-[38rem] flex-col gap-4 px-4 py-16">
      <h1 className="text-[28px] leading-tight">Este pasaporte no está publicado</h1>
      <p>Comprueba la referencia de la etiqueta. La marca puede haberlo retirado.</p>
      <p lang="en" className="text-muted">
        This passport is not published. Check the reference on the label; the brand may have
        withdrawn it.
      </p>
    </main>
  );
}
