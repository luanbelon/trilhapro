import type {
  InterestStatus,
  KnowledgeLevel,
  PaymentStatus,
  PriorityLevel,
  RegistrationStatus,
  TopicStatus,
} from "@prisma/client";

export const INTEREST_LABEL: Record<InterestStatus, string> = {
  UNDECIDED: "Aguardando decisão",
  INTERESTED: "Vou participar",
  DECIDE_LATER: "Decidir depois",
  NOT_INTERESTED: "Sem interesse",
};

export const REGISTRATION_LABEL: Record<RegistrationStatus, string> = {
  WAITING_OPENING: "Aguardando abertura",
  OPEN: "Inscrições abertas",
  SUBMITTED: "Inscrição realizada",
  CONFIRMED: "Inscrição confirmada",
  NOT_SUBMITTED: "Inscrição não realizada",
  CLOSED: "Inscrição encerrada",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  NOT_APPLICABLE: "Não aplicável",
  PENDING: "Pagamento pendente",
  PAID: "Pago",
  WAIVER_REQUESTED: "Isenção solicitada",
  WAIVER_GRANTED: "Isenção concedida",
  WAIVER_DENIED: "Isenção negada",
};

export const KNOWLEDGE_LABEL: Record<KnowledgeLevel, string> = {
  NEVER_STUDIED: "Nunca estudei",
  BASIC: "Básico",
  INTERMEDIATE: "Intermediário",
  ADVANCED: "Avançado",
  MASTERY: "Domínio do assunto",
};

export const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  VERY_HIGH: "Muito alta",
  HIGH: "Alta",
  MEDIUM: "Média",
  LOW: "Baixa",
};

export const TOPIC_STATUS_LABEL: Record<TopicStatus, string> = {
  NOT_STARTED: "Não iniciado",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluído",
  IN_REVIEW: "Em revisão",
  NEEDS_REINFORCEMENT: "Reforço necessário",
};

export const ACTIVITY_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pendente",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluída",
  SKIPPED: "Ignorada",
  OVERDUE: "Atrasada",
};

export const ACTIVITY_TYPE_LABEL: Record<string, string> = {
  THEORY: "Teoria",
  QUESTIONS: "Questões",
  REVIEW: "Revisão",
  ESSAY: "Redação",
  CUSTOM: "Personalizada",
};

export const STAGE_LABEL: Record<string, string> = {
  UPLOADING: "Enviando documento",
  PREPARING: "Preparando documento",
  GENERAL_INFO: "Identificando informações gerais",
  POSITIONS: "Identificando cargos e vagas",
  DATES: "Identificando datas importantes",
  EXAM_STRUCTURE: "Identificando estrutura das provas",
  SYLLABUS: "Extraindo conteúdo programático",
  VALIDATING: "Validando informações",
  FINALIZING: "Finalizando análise",
  DONE: "Análise concluída",
};
