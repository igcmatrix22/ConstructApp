export enum GateStatus {
  BLOQUEADO = 'Bloqueado',
  EM_ANDAMENTO = 'Em andamento',
  LIBERADO = 'Liberado',
  CONCLUIDO = 'Concluído'
}

export enum ItemStatus {
  PENDENTE = 'Pendente',
  EM_ANDAMENTO = 'Em andamento',
  CONCLUIDO = 'Concluído'
}

export enum RiskStatus {
  ABERTO = 'Aberto',
  MITIGANDO = 'Mitigando',
  ENCERRADO = 'Encerrado'
}

export enum RiskStrategy {
  EVITAR = 'Evitar',
  PREVENIR = 'Prevenir',
  MITIGAR = 'Mitigar',
  ACEITAR = 'Aceitar'
}

export enum RiskSeverity {
  BAIXO = 'Baixo',
  MEDIO = 'Médio',
  ALTO = 'Alto'
}

export enum ProjectStandard {
  ECONOMICO = 'Econômico',
  MEDIO = 'Médio',
  ALTO = 'Alto'
}

export enum ProjectType {
  CONSTRUCAO = 'Construção',
  REFORMA = 'Reforma'
}

export enum ConstructionMethod {
  ALVENARIA_CONVENCIONAL = 'Alvenaria Convencional',
  ALVENARIA_ESTRUTURAL = 'Alvenaria Estrutural',
  STEEL_FRAME = 'Steel Frame',
  MADEIRA = 'Madeira de Lei',
  CONCRETO_MOLDADO = 'Concreto Moldado (Paredes de Concreto)'
}

export enum UserRole {
  DONO = 'Dono/Proprietário',
  EMPREITEIRO = 'Empreiteiro/Construtora',
  ADMIN = 'Administrador/Gerente de Projeto'
}

export enum RoomType {
  SUITE = 'Suíte',
  QUARTO = 'Quarto',
  BANHEIRO = 'Banheiro',
  COZINHA = 'Cozinha',
  SALA_ESTAR = 'Sala de Estar',
  SALA_JANTAR = 'Sala de Jantar',
  VARANDA = 'Varanda/Sacada',
  LAVANDERIA = 'Lavanderia/Área de Serviço',
  GARAGEM = 'Garagem',
  ESCRITORIO = 'Escritório',
  CLOSET = 'Closet',
  OUTRO = 'Outro'
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  area?: number;
  floor: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
}

export interface MaterialItem {
  id: string;
  name: string;
  plannedCost: number;
  actualCost: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  plannedCost: number;
  actualCost: number;
}

export interface Comment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type: string;
  url: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  gateId: string;
  title: string;
  description: string;
  isCritical: boolean;
  status: ItemStatus;
  notes: string;
  comments: Comment[];
  attachments: Attachment[];
}

export interface Gate {
  id: string;
  name: string;
  orderIndex: number;
  status: GateStatus;
  items: ChecklistItem[];
  budgetMaterial: number;
  budgetLabor: number;
  actualMaterial: number;
  actualLabor: number;
  durationDays: number;
  actualDurationDays: number;
  materials: MaterialItem[];
  services: ServiceItem[];
}

export interface Risk {
  id: string;
  code: string;
  title: string;
  description: string;
  phase: string;
  probability: 1 | 2 | 3;
  impactFinancial: 1 | 2 | 3;
  impactTime: 1 | 2 | 3;
  score: number;
  severity: RiskSeverity;
  responseStrategy: RiskStrategy;
  status: RiskStatus;
  owner: string;
  dueDate: string;
  mitigationPlan: string;
}

export interface ChangeRequest {
  id: string;
  title: string;
  description: string;
  reason: string;
  impactCostValue: number;
  impactTimeDays: number;
  approved: boolean;
  approverName?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface SimulationParams {
  name: string;
  area: number;
  lotWidth: number;
  lotLength: number;
  floors: number;
  rooms: number;
  standard: ProjectStandard;
  type: ProjectType;
  method: ConstructionMethod;
  startDate: string;
}

export interface Project extends SimulationParams {
  id: string;
  location: string;
  state: string;
  city: string;
  budgetBaseline: number;
  contingencyPercent: number;
  budgetCurrent: number;
  deadlineBaseline: string;
  deadlineCurrent: string;
  baselineVersion: number;
  managerName: string;
  managerRole: string;
  gates: Gate[];
  risks: Risk[];
  changes: ChangeRequest[];
  roomsList: Room[];
  ownerId: string;
  assignedUserIds: string[];
}