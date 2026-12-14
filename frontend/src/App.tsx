const foundationChecks = [
  'React + Vite + TypeScript',
  'NestJS preparado para a API',
  'PostgreSQL + Prisma preparados',
  'Docker e ambientes separados',
]

function App() {
  return (
    <main className="shell">
      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">Sprint 0 · Fundação do projecto</p>
        <h1 id="page-title">Uma base clara para ligar quem produz a quem procura.</h1>
        <p className="lead">
          Estamos a preparar o Directório Nacional de Fornecedores Alimentares de Moçambique.
          As funcionalidades de negócio começam depois de fecharmos o modelo de dados e as regras.
        </p>
        <div className="status" role="status">
          <span className="status-dot" aria-hidden="true" />
          Fundação técnica em preparação
        </div>
      </section>

      <section className="foundation" aria-labelledby="foundation-title">
        <div className="section-heading">
          <p className="eyebrow">O que estamos a preparar</p>
          <h2 id="foundation-title">Quatro pilares, uma direcção.</h2>
        </div>
        <ul className="check-list">
          {foundationChecks.map((check) => (
            <li key={check}>
              <span className="check" aria-hidden="true">↗</span>
              <span>{check}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

export default App
