// Espera um endereço responder (o build de produção ficar pronto) antes de subir o Worker.
const url = process.argv[2]
const deadline = Date.now() + 240_000
for (;;) {
  try {
    const res = await fetch(url)
    if (res.ok) process.exit(0)
  } catch {
    // Ainda não subiu.
  }
  if (Date.now() > deadline) {
    console.error(`Sem resposta de ${url}`)
    process.exit(1)
  }
  await new Promise((r) => setTimeout(r, 1000))
}
