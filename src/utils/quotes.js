export const FINANCIAL_QUOTES = [
  {
    text: 'No ahorres lo que te queda después de gastar; gasta lo que te queda después de ahorrar.',
    author: 'Warren Buffett',
    tag: 'Ahorro',
  },
  {
    text: 'Cuida los pequeños gastos; una pequeña fuga puede hundir un gran barco.',
    author: 'Benjamin Franklin',
    tag: 'Control de gastos',
  },
  {
    text: 'La riqueza no consiste en tener grandes posesiones, sino en tener pocas necesidades.',
    author: 'Epicteto',
    tag: 'Mentalidad',
  },
  {
    text: 'El interés compuesto es la octava maravilla del mundo. Quien lo entiende, lo gana; quien no, lo paga.',
    author: 'Atribuida a Albert Einstein',
    tag: 'Intereses y deudas',
  },
  {
    text: 'Un presupuesto es decirle a tu dinero a dónde ir, en lugar de preguntarte a dónde se fue.',
    author: 'Dave Ramsey',
    tag: 'Presupuesto',
  },
  {
    text: 'Ahorrar dinero es la brecha entre tu ego y tus ingresos.',
    author: 'Morgan Housel',
    tag: 'Psicología del dinero',
  },
  {
    text: 'La libertad financiera está disponible para aquellos que aprenden sobre ella y trabajan por ella.',
    author: 'Robert Kiyosaki',
    tag: 'Libertad financiera',
  },
  {
    text: 'Si compras cosas que no necesitas, pronto tendrás que vender cosas que sí necesitas.',
    author: 'Warren Buffett',
    tag: 'Disciplina',
  },
  {
    text: 'La deuda es el peor enemigo de tu futuro yo; cada abono extra compra días de tranquilidad.',
    author: 'Principio financiero',
    tag: 'Salir de deudas',
  },
  {
    text: 'El tiempo es tu amigo; el impulso es tu enemigo.',
    author: 'John C. Bogle',
    tag: 'Paciencia',
  },
  {
    text: 'No es cuánto dinero ganas, sino cuánto dinero conservas y qué tan duro trabaja para ti.',
    author: 'Robert Kiyosaki',
    tag: 'Patrimonio',
  },
  {
    text: 'Gasta extravagantemente en las cosas que amas y recorta sin piedad en las cosas que no te importan.',
    author: 'Ramit Sethi',
    tag: 'Prioridades',
  },
  {
    text: 'El primer paso para salir de un hoyo es dejar de cavar.',
    author: 'Will Rogers',
    tag: 'Salir de deudas',
  },
  {
    text: 'Controlar tu dinero es controlar tu tiempo, y el tiempo es el dividendo más alto que el dinero puede pagar.',
    author: 'Morgan Housel',
    tag: 'Libertad',
  },
  {
    text: 'Una inversión en conocimiento siempre paga el mejor interés.',
    author: 'Benjamin Franklin',
    tag: 'Educación',
  },
  {
    text: 'La clave para hacer dinero no es predecir el futuro, sino mantener buenos hábitos cada mes.',
    author: 'Peter Lynch',
    tag: 'Hábitos',
  },
  {
    text: 'El hombre que sabe gastar y ahorrar es el más feliz, porque disfruta de ambas cosas.',
    author: 'Samuel Johnson',
    tag: 'Equilibrio',
  },
  {
    text: 'El dinero es un excelente sirviente, pero un pésimo amo.',
    author: 'Francis Bacon',
    tag: 'Control',
  },
  {
    text: 'La constancia en pequeños ahorros semanales supera a los grandes planes que nunca empiezan.',
    author: 'Sabiduría financiera',
    tag: 'Ahorro',
  },
  {
    text: 'Págate a ti mismo primero: trata tu ahorro mensual como la factura más importante del mes.',
    author: 'George S. Clason',
    tag: 'Ahorro',
  },
  {
    text: 'La regla número uno es no perder dinero. La regla número dos es nunca olvidar la regla número uno.',
    author: 'Warren Buffett',
    tag: 'Prudencia',
  },
  {
    text: 'Quien vive por debajo de sus posibilidades duerme mejor que quien presume lo que aún debe.',
    author: 'Séneca (adaptado)',
    tag: 'Tranquilidad',
  },
];

export function getRandomQuote(excludeIndex = -1) {
  if (FINANCIAL_QUOTES.length <= 1) return { quote: FINANCIAL_QUOTES[0], index: 0 };
  let idx = Math.floor(Math.random() * FINANCIAL_QUOTES.length);
  if (idx === excludeIndex) {
    idx = (idx + 1) % FINANCIAL_QUOTES.length;
  }
  return { quote: FINANCIAL_QUOTES[idx], index: idx };
}
