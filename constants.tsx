
import { 
  GateStatus, ItemStatus, RiskStatus, RiskStrategy, RiskSeverity, 
  Risk, Gate, ProjectStandard, ProjectType, ConstructionMethod, SimulationParams 
} from './types';

export const calculateRiskScore = (p: number, ifin: number, itime: number) => p * (ifin + itime);

export const getSeverity = (score: number): RiskSeverity => {
  if (score <= 5) return RiskSeverity.BAIXO;
  if (score <= 11) return RiskSeverity.MEDIO;
  return RiskSeverity.ALTO;
};

// Base de custo aproximada por m2 (CUB Médio Brasil adaptado)
export const BASE_COSTS = {
  [ProjectStandard.ECONOMICO]: 1650,
  [ProjectStandard.MEDIO]: 2400,
  [ProjectStandard.ALTO]: 3900
};

// Fatores de Método Construtivo (Referência SINAPI/CUB)
export const METHOD_FACTORS = {
  [ConstructionMethod.ALVENARIA_CONVENCIONAL]: 1.0,
  [ConstructionMethod.ALVENARIA_ESTRUTURAL]: 0.92,
  [ConstructionMethod.STEEL_FRAME]: 1.25,
  [ConstructionMethod.MADEIRA]: 0.85,
  [ConstructionMethod.CONCRETO_MOLDADO]: 1.10
};

// Tempo por m2 (dias) conforme método
export const METHOD_TIME_FACTORS = {
  [ConstructionMethod.ALVENARIA_CONVENCIONAL]: 2.5,
  [ConstructionMethod.ALVENARIA_ESTRUTURAL]: 2.1,
  [ConstructionMethod.STEEL_FRAME]: 1.4,
  [ConstructionMethod.MADEIRA]: 1.6,
  [ConstructionMethod.CONCRETO_MOLDADO]: 1.8
};

export const OFFICIAL_STAGES = [
  { 
    name: "Serviços Preliminares", pct: 0.05, labor: 0.4,
    materials: ["Tapume", "Placa de Obra", "Locação (Gabarito)", "Energia/Água Provisória"],
    services: ["Limpeza do Terreno", "Instalações Provisórias", "Locação da Obra"]
  },
  { 
    name: "Fundação", pct: 0.08, labor: 0.45,
    materials: ["Aço CA-50", "Concreto Usinado", "Tábuas e Sarrafos", "Arame Recozido"],
    services: ["Escavação Manual/Mecânica", "Armação", "Concretagem", "Impermeabilização de Baldrame"]
  },
  { 
    name: "Estrutura", pct: 0.15, labor: 0.5,
    materials: ["Concreto Fck 25MPa", "Aço para Lajes/Vigas", "Eshcoras Metálicas (Locação)", "Blocos de Enchimento"],
    services: ["Montagem de Fôrmas", "Armação de Lajes e Vigas", "Lançamento de Concreto", "Desforma"]
  },
  { 
    name: "Alvenaria", pct: 0.10, labor: 0.45,
    materials: ["Blocos Cerâmicos/Concreto", "Cimento", "Areia Média", "Cal Hidratada"],
    services: ["Levantamento de Alvenaria", "Vergas e Contravergas", "Chumbamento de Esquadrias"]
  },
  { 
    name: "Cobertura", pct: 0.07, labor: 0.4,
    materials: ["Telhas", "Madeiramento/Estrutura Metálica", "Calhas e Rufos", "Manta Térmica"],
    services: ["Montagem da Estrutura", "Telhamento", "Instalação de Calhas"]
  },
  { 
    name: "Instalações", pct: 0.12, labor: 0.4,
    materials: ["Tubos PVC Esgoto/Água", "Cabos Elétricos", "Caixas de Passagem", "Disjuntores"],
    services: ["Instalações Hidrossanitárias", "Passagem de Eletrodutos e Cabos", "Teste de Estanqueidade"]
  },
  { 
    name: "Revestimentos", pct: 0.15, labor: 0.55,
    materials: ["Argamassa de Reboco", "Chapisco", "Gesso Liso", "Telas para Fachada"],
    services: ["Chapisco e Emboço", "Reboco Interno/Externo", "Aplicação de Gesso"]
  },
  { 
    name: "Acabamentos", pct: 0.18, labor: 0.4,
    materials: ["Pisos Porcelanato/Cerâmico", "Azulejos", "Argamassa AC-III", "Rejunte"],
    services: ["Assentamento de Pisos", "Revestimento de Paredes", "Instalação de Bancadas"]
  },
  { 
    name: "Pintura", pct: 0.05, labor: 0.6,
    materials: ["Tinta Acrílica", "Massa Corrida/Acrílica", "Selador", "Lixas/Rolos"],
    services: ["Lixamento", "Aplicação de Massa", "Pintura de Paredes e Tetos"]
  },
  { 
    name: "Finalização", pct: 0.05, labor: 0.5,
    materials: ["Metais Sanitários", "Louças", "Luminárias", "Espelhos de Tomadas"],
    services: ["Limpeza Pós-Obra", "Instalação de Louças e Metais", "Vistoria Final"]
  }
];

export const calculateProjectMetrics = (params: SimulationParams) => {
  const baseCost = BASE_COSTS[params.standard];
  const methodFactor = METHOD_FACTORS[params.method];
  const floorFactor = params.floors > 1 ? 1 + (params.floors - 1) * 0.15 : 1.0;
  const typeFactor = params.type === ProjectType.REFORMA ? 0.7 : 1.0;
  
  const totalCost = params.area * baseCost * methodFactor * floorFactor * typeFactor;
  
  const timeFactor = METHOD_TIME_FACTORS[params.method];
  const totalDays = Math.ceil((params.area * timeFactor) + (params.floors * 20) + (params.rooms * 3));
  
  return { totalCost, totalDays };
};

export const createInitialGates = (totalBudget: number, totalDays: number): Gate[] => {
  return OFFICIAL_STAGES.map((stage, idx) => {
    const stageBudget = totalBudget * stage.pct;
    const materialBudget = stageBudget * (1 - stage.labor);
    const laborBudget = stageBudget * stage.labor;

    // Distribuição proporcional dos materiais e serviços padrões
    const materials = stage.materials.map((mName, mIdx) => ({
      id: `m-${idx}-${mIdx}`,
      name: mName,
      plannedCost: materialBudget / stage.materials.length,
      actualCost: 0
    }));

    const services = stage.services.map((sName, sIdx) => ({
      id: `s-${idx}-${sIdx}`,
      name: sName,
      plannedCost: laborBudget / stage.services.length,
      actualCost: 0
    }));

    return {
      id: `g${idx}`,
      name: stage.name,
      orderIndex: idx,
      status: idx === 0 ? GateStatus.EM_ANDAMENTO : GateStatus.BLOQUEADO,
      budgetMaterial: materialBudget,
      budgetLabor: laborBudget,
      actualMaterial: 0,
      actualLabor: 0,
      durationDays: Math.ceil(totalDays * stage.pct),
      actualDurationDays: 0,
      materials,
      services,
      items: [
        { 
          id: `i${idx}-1`, gateId: `g${idx}`, 
          title: `Concluir ${stage.name}`, 
          description: `Item crítico para liberação da próxima etapa`, 
          isCritical: true, status: ItemStatus.PENDENTE, 
          notes: '', comments: [], attachments: [] 
        },
        { 
          id: `i${idx}-2`, gateId: `g${idx}`, 
          title: `Validar materiais de ${stage.name}`, 
          description: `Conferência de entrega e qualidade`, 
          isCritical: false, status: ItemStatus.PENDENTE, 
          notes: '', comments: [], attachments: [] 
        }
      ]
    };
  });
};

export const INITIAL_RISKS_SEED: Risk[] = [
  { id: 'r1', code: 'R1', title: 'Atraso na Fundação (Chuvas)', description: 'Impacto direto no cronograma crítico', phase: 'Fundação', probability: 2, impactFinancial: 2, impactTime: 3, score: 10, severity: RiskSeverity.MEDIO, responseStrategy: RiskStrategy.MITIGAR, status: RiskStatus.ABERTO, owner: 'Engenheiro', dueDate: '', mitigationPlan: 'Ajuste de drenagem temporária' },
  { id: 'r2', code: 'R2', title: 'Oscilação de Preços (Insumos)', description: 'Risco financeiro de mercado', phase: 'Estrutura', probability: 3, impactFinancial: 3, impactTime: 1, score: 12, severity: RiskSeverity.ALTO, responseStrategy: RiskStrategy.EVITAR, status: RiskStatus.ABERTO, owner: 'Gestor', dueDate: '', mitigationPlan: 'Compra antecipada do lote de estrutura' },
  { id: 'r3', code: 'R3', title: 'Mão de obra especializada escassa', description: 'Dificuldade de encontrar profissionais para o método escolhido', phase: 'Execução', probability: 2, impactFinancial: 2, impactTime: 2, score: 8, severity: RiskSeverity.MEDIO, responseStrategy: RiskStrategy.PREVENIR, status: RiskStatus.ABERTO, owner: 'RH', dueDate: '', mitigationPlan: 'Contratação antecipada e treinamento' }
];
