import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, CheckSquare, AlertTriangle, FileEdit, Settings, 
  ChevronRight, Clock, Lock, PlusCircle, TrendingUp, 
  BarChart3, Calendar, DollarSign, User as UserIcon, ArrowLeft, Building2, 
  Trash2, Pencil, FileText, MessageSquare, Paperclip, X, Layout, 
  Calculator, Info, AlertCircle, HardHat, ChevronDown, ChevronUp,
  MapPin, Ruler, Check, Layers, DoorOpen, Save, Hammer, Package, Briefcase,
  LogIn, UserPlus, LogOut, Users, ShieldAlert, KeyRound, Wallet, Coins, Bed, Sofa, Utensils,
  ArrowUp, ArrowDown, Sparkles, Send, ShieldCheck, UserCog, GripVertical, PieChart, BarChart4, Table as TableIcon
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Project, Gate, Risk, ChangeRequest, GateStatus, ItemStatus, RiskSeverity, 
  RiskStatus, ChecklistItem, Comment, Attachment, ProjectStandard, ProjectType, 
  SimulationParams, RiskStrategy, ConstructionMethod, MaterialItem, ServiceItem,
  User, UserRole, Room, RoomType
} from './types';
import { 
  calculateRiskScore, getSeverity, BASE_COSTS, INITIAL_RISKS_SEED, createInitialGates, OFFICIAL_STAGES, calculateProjectMetrics 
} from './constants';

// --- Sub-componentes de UI ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
      active 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <Icon size={18} />
    <span className="font-semibold text-sm">{label}</span>
  </button>
);

const Card = ({ children, className = "", onClick, onDragOver, onDrop }: { children?: React.ReactNode, className?: string, onClick?: () => void, onDragOver?: React.DragEventHandler, onDrop?: React.DragEventHandler, key?: React.Key }) => (
  <div 
    onClick={onClick}
    onDragOver={onDragOver}
    onDrop={onDrop}
    className={`bg-white rounded-3xl shadow-sm border border-slate-100 p-6 ${className} ${onClick ? 'cursor-pointer hover:border-indigo-300 transition-all active:scale-[0.98]' : ''}`}
  >
    {children}
  </div>
);

const Badge = ({ children, color = "indigo" }: { children?: React.ReactNode, color?: string }) => {
  const colors: Record<string, string> = {
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100",
    green: "bg-emerald-50 text-emerald-700 border-emerald-100",
    red: "bg-rose-50 text-rose-700 border-rose-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border uppercase tracking-widest ${colors[color]}`}>
      {children}
    </span>
  );
};

// --- Aplicação Principal ---

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<'auth' | 'register' | 'landing' | 'input' | 'result' | 'dashboard' | 'projectList'>('auth');
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('obra_analitica_users');
    const defaultUsers: User[] = [
      { id: 'u1', name: 'Admin IGC', email: 'igc.matrix@gmail.com', password: '123', role: UserRole.ADMIN },
      { id: 'u2', name: 'Augusto Steel', email: 'augusto@augustosteel.com', password: '123', role: UserRole.EMPREITEIRO }
    ];
    if (!saved) return defaultUsers;
    const parsed = JSON.parse(saved);
    if (!parsed.some((u: User) => u.email === 'igc.matrix@gmail.com')) {
      return [...defaultUsers, ...parsed];
    }
    return parsed;
  });
  
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('obra_analitica_session');
    return saved ? JSON.parse(saved) : null;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('obra_analitica_v5');
    if (saved) return JSON.parse(saved);

    // Projeto Pré-Criado: URBE365
    const urbeParams: SimulationParams = {
      name: 'URBE365',
      type: ProjectType.CONSTRUCAO,
      standard: ProjectStandard.ALTO,
      area: 200,
      lotWidth: 10,
      lotLength: 25,
      floors: 2,
      rooms: 14,
      method: ConstructionMethod.STEEL_FRAME,
      startDate: '2026-04-01'
    };

    const metrics = calculateProjectMetrics(urbeParams);
    
    const initialRooms = Array.from({ length: urbeParams.rooms }).map((_, i) => ({
      id: `room-def-${i}`,
      name: `Ambiente ${i + 1}`,
      type: RoomType.OUTRO,
      floor: (i % urbeParams.floors) + 1
    }));

    const urbeProject: Project = {
      ...urbeParams,
      id: 'urbe365-default',
      location: 'Local Padrão',
      state: 'SP',
      city: 'São Paulo',
      budgetBaseline: metrics.totalCost,
      contingencyPercent: 10,
      budgetCurrent: metrics.totalCost,
      deadlineBaseline: new Date(new Date(urbeParams.startDate).getTime() + metrics.totalDays * 86400000).toISOString().split('T')[0],
      deadlineCurrent: new Date(new Date(urbeParams.startDate).getTime() + metrics.totalDays * 86400000).toISOString().split('T')[0],
      baselineVersion: 1,
      managerName: 'Admin IGC',
      managerRole: UserRole.ADMIN,
      gates: createInitialGates(metrics.totalCost, metrics.totalDays),
      risks: INITIAL_RISKS_SEED,
      changes: [],
      roomsList: initialRooms,
      ownerId: 'u1',
      assignedUserIds: ['u1', 'u2']
    };

    return [urbeProject];
  });

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [showRiskModal, setShowRiskModal] = useState(false);
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [showNewGateModal, setShowNewGateModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState<User | boolean>(false); // false | true (new) | User (edit)
  const [editingGateId, setEditingGateId] = useState<string | null>(null);
  const [isGeneratingRisks, setIsGeneratingRisks] = useState(false);

  // BI State
  const [biConfig, setBiConfig] = useState<{
    dimension: string | null;
    metric: string | null;
    chartType: 'bar' | 'pie' | 'table';
  }>({ dimension: null, metric: null, chartType: 'bar' });
  const [isDragging, setIsDragging] = useState(false);

  const [expandedSection, setExpandedSection] = useState<{gateId: string, type: 'materials' | 'services'} | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemCost, setNewItemCost] = useState(0);
  const [newCommentText, setNewCommentText] = useState("");

  const [formData, setFormData] = useState<SimulationParams>({
    name: '',
    type: ProjectType.CONSTRUCAO,
    standard: ProjectStandard.MEDIO,
    area: 120,
    lotWidth: 10,
    lotLength: 20,
    floors: 1,
    rooms: 5,
    method: ConstructionMethod.ALVENARIA_CONVENCIONAL,
    startDate: new Date().toISOString().split('T')[0]
  });

  const [assignedUsers, setAssignedUsers] = useState<string[]>(['u1', 'u2']);
  const [expandedGates, setExpandedGates] = useState<Set<string>>(new Set());
  const [selectedItem, setSelectedItem] = useState<ChecklistItem | null>(null);
  const [localItemNotes, setLocalItemNotes] = useState("");

  const isMasterAdmin = currentUser?.email === 'igc.matrix@gmail.com';

  const createInitialRooms = (count: number, floors: number): Room[] => {
    return Array.from({ length: count }).map((_, i) => ({
      id: `room-${Date.now()}-${i}`,
      name: `Ambiente ${i + 1}`,
      type: RoomType.OUTRO,
      floor: (i % floors) + 1
    }));
  };

  useEffect(() => {
    localStorage.setItem('obra_analitica_v5', JSON.stringify(projects));
  }, [projects]);
  
  useEffect(() => {
    localStorage.setItem('obra_analitica_users', JSON.stringify(users));
  }, [users]);
  
  useEffect(() => {
    if (currentUser) localStorage.setItem('obra_analitica_session', JSON.stringify(currentUser));
    else localStorage.removeItem('obra_analitica_session');
  }, [currentUser]);

  const filteredProjects = useMemo(() => {
    if (!currentUser) return [];
    if (isMasterAdmin) return projects;
    return projects.filter(p => p.ownerId === currentUser.id || p.assignedUserIds.includes(currentUser.id));
  }, [projects, currentUser, isMasterAdmin]);

  const currentProject = useMemo(() => projects.find(p => p.id === currentProjectId) || null, [projects, currentProjectId]);

  const calculation = useMemo(() => calculateProjectMetrics(formData), [formData]);

  const updateGatesProgression = (gates: Gate[]) => {
    const sorted = [...gates].sort((a, b) => a.orderIndex - b.orderIndex);
    let anyPrevNotDone = false;
    
    return sorted.map((gate, i) => {
      const allCriticalDone = gate.items
        .filter(it => it.isCritical)
        .every(it => it.status === ItemStatus.CONCLUIDO);
      
      let newStatus = gate.status;

      if (anyPrevNotDone) {
        newStatus = GateStatus.BLOQUEADO;
      } else {
        if (allCriticalDone) {
          newStatus = GateStatus.CONCLUIDO;
        } else {
          newStatus = GateStatus.EM_ANDAMENTO;
          anyPrevNotDone = true;
        }
      }
      return { ...gate, status: newStatus, orderIndex: i };
    });
  };

  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = f.get('email') as string;
    const pass = f.get('password') as string;
    const user = users.find(u => u.email === email && u.password === pass);
    if (user) {
      setCurrentUser(user);
      setCurrentScreen('landing');
      setActiveTab('dashboard');
    } else {
      alert("Credenciais inválidas");
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentScreen('auth');
    setActiveTab('dashboard');
  };

  const handleRegister = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = f.get('email') as string;
    
    if (users.some(u => u.email === email)) {
      alert("E-mail já cadastrado!");
      return;
    }

    const newUser: User = {
      id: Date.now().toString(),
      name: f.get('name') as string,
      email: email,
      password: f.get('password') as string,
      role: f.get('role') as UserRole
    };

    setUsers([...users, newUser]);
    alert("Usuário criado com sucesso!");
    if (currentScreen === 'register') {
      setCurrentScreen('auth');
    } else {
      setShowUserModal(false);
    }
  };

  const handleUpdateUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (typeof showUserModal === 'boolean') return;
    
    const f = new FormData(e.currentTarget);
    const updatedUser: User = {
      ...showUserModal,
      name: f.get('name') as string,
      email: f.get('email') as string,
      role: f.get('role') as UserRole,
      password: (f.get('password') as string) || showUserModal.password
    };

    setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
    setShowUserModal(false);
  };

  const handleDeleteUser = (id: string) => {
    const userToDelete = users.find(u => u.id === id);
    if (userToDelete?.email === 'igc.matrix@gmail.com') {
      alert("O administrador mestre não pode ser removido.");
      return;
    }
    if (confirm("Deseja realmente excluir este usuário?")) {
      setUsers(prev => prev.filter(u => u.id !== id));
    }
  };

  const handleStartCalculation = () => {
    if (!currentUser) return;
    const id = Date.now().toString();
    const metrics = calculateProjectMetrics(formData);
    const newProject: Project = {
      ...formData,
      id,
      location: 'Minha Obra',
      state: 'SP',
      city: '',
      budgetBaseline: metrics.totalCost,
      contingencyPercent: 10,
      budgetCurrent: metrics.totalCost,
      deadlineBaseline: new Date(new Date(formData.startDate).getTime() + metrics.totalDays * 86400000).toISOString().split('T')[0],
      deadlineCurrent: new Date(new Date(formData.startDate).getTime() + metrics.totalDays * 86400000).toISOString().split('T')[0],
      baselineVersion: 1,
      managerName: currentUser.name,
      managerRole: currentUser.role,
      gates: createInitialGates(metrics.totalCost, metrics.totalDays),
      risks: INITIAL_RISKS_SEED,
      changes: [],
      roomsList: createInitialRooms(formData.rooms, formData.floors),
      ownerId: currentUser.id,
      assignedUserIds: assignedUsers
    };
    setProjects([...projects, newProject]);
    setCurrentProjectId(id);
    setCurrentScreen('result');
  };

  const handleDeleteProject = (id: string) => {
    if (confirm("Tem certeza que deseja excluir este projeto?")) {
      setProjects(prev => prev.filter(p => p.id !== id));
    }
  };

  const handleUpdateProjectSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProjectId || !currentProject || !currentUser) return;
    
    const newMetrics = calculateProjectMetrics(formData);
    
    // 1. Verificar se houve mudança estrutural (cômodos/pavimentos)
    let updatedRoomsList = currentProject.roomsList;
    if (formData.rooms !== currentProject.rooms || formData.floors !== currentProject.floors) {
      if (confirm("A quantidade de cômodos ou pavimentos foi alterada. A lista de ambientes será redefinida. Deseja continuar?")) {
        updatedRoomsList = createInitialRooms(formData.rooms, formData.floors);
      } else {
        return; // Cancela operação
      }
    }

    // 2. Atualizar Gates (Recalcular valores mas manter progresso)
    const updatedGates = currentProject.gates.map((gate, idx) => {
      const stageDef = OFFICIAL_STAGES[idx];
      // Se não houver definição correspondente (ex: gates extras), mantemos como está ou aplicamos lógica genérica. 
      // Assumindo estrutura padrão para simplificação.
      if (!stageDef) return gate;

      const stageBudget = newMetrics.totalCost * stageDef.pct;
      const newMatBudget = stageBudget * (1 - stageDef.labor);
      const newLabBudget = stageBudget * stageDef.labor;
      const newDuration = Math.ceil(newMetrics.totalDays * stageDef.pct);

      return {
        ...gate,
        budgetMaterial: newMatBudget,
        budgetLabor: newLabBudget,
        durationDays: newDuration,
        // Atualiza proporcionalmente os subitens planejados
        materials: gate.materials.map(m => ({ ...m, plannedCost: newMatBudget / (gate.materials.length || 1) })),
        services: gate.services.map(s => ({ ...s, plannedCost: newLabBudget / (gate.services.length || 1) }))
      };
    });

    // 3. Atualizar Totais
    const approvedCostChanges = currentProject.changes.filter(c => c.approved).reduce((acc, c) => acc + c.impactCostValue, 0);
    const approvedTimeChanges = currentProject.changes.filter(c => c.approved).reduce((acc, c) => acc + c.impactTimeDays, 0);

    const updatedProject: Project = {
      ...currentProject,
      ...formData,
      budgetBaseline: newMetrics.totalCost,
      budgetCurrent: newMetrics.totalCost + approvedCostChanges,
      deadlineBaseline: new Date(new Date(formData.startDate).getTime() + newMetrics.totalDays * 86400000).toISOString().split('T')[0],
      deadlineCurrent: new Date(new Date(formData.startDate).getTime() + (newMetrics.totalDays + approvedTimeChanges) * 86400000).toISOString().split('T')[0],
      gates: updatedGates,
      roomsList: updatedRoomsList,
      assignedUserIds: assignedUsers,
      baselineVersion: currentProject.baselineVersion + 1
    };

    setProjects(prev => prev.map(p => p.id === currentProjectId ? updatedProject : p));
    setShowEditModal(false);
    alert("Projeto atualizado com sucesso!");
  };

  const handleUpdateRoom = (roomId: string, updates: Partial<Room>) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== currentProjectId) return p;
      return {
        ...p,
        roomsList: p.roomsList.map(r => r.id === roomId ? { ...r, ...updates } : r)
      };
    }));
  };

  const handleToggleGate = (id: string) => {
    const next = new Set(expandedGates);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedGates(next);
  };

  const handleToggleItem = (gateId: string, itemId: string) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== currentProjectId) return p;
      const updatedGates = p.gates.map(g => g.id === gateId ? {
        ...g, items: g.items.map(it => it.id === itemId ? {
          ...it, status: it.status === ItemStatus.CONCLUIDO ? ItemStatus.PENDENTE : ItemStatus.CONCLUIDO
        } : it)
      } : g);
      return { ...p, gates: updateGatesProgression(updatedGates) };
    }));
  };

  const handleAddComment = () => {
    if (!newCommentText || !selectedItem || !currentUser) return;
    const comment: Comment = {
      id: Date.now().toString(),
      author: currentUser.name,
      text: newCommentText,
      createdAt: new Date().toISOString()
    };
    setProjects(prev => prev.map(p => {
      if (p.id !== currentProjectId) return p;
      return {
        ...p,
        gates: p.gates.map(g => g.id === selectedItem.gateId ? {
          ...g,
          items: g.items.map(it => it.id === selectedItem.id ? { ...it, comments: [...it.comments, comment] } : it)
        } : g)
      };
    }));
    setNewCommentText("");
  };

  const handleSaveItemNotes = () => {
    if (!selectedItem) return;
    setProjects(prev => prev.map(p => p.id === currentProjectId ? {
      ...p, gates: p.gates.map(g => g.id === selectedItem.gateId ? {
        ...g, items: g.items.map(it => it.id === selectedItem.id ? { ...it, notes: localItemNotes } : it)
      } : g)
    } : p));
    setShowItemModal(false);
  };

  const handleApproveChange = (id: string) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== currentProjectId) return p;
      const change = p.changes.find(c => c.id === id);
      if (!change || change.approved) return p;
      return {
        ...p,
        budgetCurrent: p.budgetCurrent + change.impactCostValue,
        changes: p.changes.map(c => c.id === id ? { ...c, approved: true, approverName: currentUser?.name, approvedAt: new Date().toISOString() } : c)
      };
    }));
  };

  const handleAddChangeRequest = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentProject) return;

    const f = new FormData(e.currentTarget);
    const newChange: ChangeRequest = {
      id: Date.now().toString(),
      title: f.get('title') as string,
      description: f.get('description') as string,
      reason: (f.get('description') as string) || '',
      impactCostValue: parseFloat(f.get('cost') as string) || 0,
      impactTimeDays: parseInt(f.get('days') as string) || 0,
      approved: false,
      createdAt: new Date().toISOString()
    };

    setProjects(prev => prev.map(p => p.id === currentProjectId ? {
      ...p,
      changes: [...p.changes, newChange]
    } : p));
    setShowChangeModal(false);
  };

  const generateRisksWithAI = async () => {
    if (!currentProject) return;
    setIsGeneratingRisks(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `Como um especialista em gestão de riscos na construção civil, analise este projeto residencial:
      Nome: ${currentProject.name}, Área: ${currentProject.area}m², Pavimentos: ${currentProject.floors}, Método: ${currentProject.method}, Padrão: ${currentProject.standard}
      Gere 5 riscos potenciais específicos. Retorne APENAS um array JSON: [{"title": "string", "description": "string", "phase": "string", "probability": 1-3, "impactFinancial": 1-3, "impactTime": 1-3}]`;
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });
      const aiRisks = JSON.parse(response.text || "[]");
      const mappedRisks: Risk[] = aiRisks.map((r: any, idx: number) => {
        const score = calculateRiskScore(r.probability, r.impactFinancial, r.impactTime);
        return {
          ...r,
          id: `ai-r-${Date.now()}-${idx}`,
          code: `AI-R${idx+1}`,
          score, severity: getSeverity(score),
          status: RiskStatus.ABERTO, responseStrategy: RiskStrategy.MITIGAR,
          owner: 'IA Analyzer', mitigationPlan: 'Sugerido pela IA.'
        };
      });
      setProjects(prev => prev.map(p => p.id === currentProjectId ? { ...p, risks: [...p.risks, ...mappedRisks] } : p));
    } catch (e) { console.error(e); } finally { setIsGeneratingRisks(false); }
  };

  const handleSaveGate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = f.get('gateName') as string;
    const pos = parseInt(f.get('gatePos') as string);
    if (!name || !currentProject) return;

    if (editingGateId) {
      setProjects(prev => prev.map(p => {
        if (p.id !== currentProjectId) return p;
        const otherGates = p.gates.filter(g => g.id !== editingGateId);
        const target = p.gates.find(g => g.id === editingGateId)!;
        const newGates = [...otherGates];
        newGates.splice(pos - 1, 0, { ...target, name });
        return { ...p, gates: updateGatesProgression(newGates) };
      }));
    } else {
      const gateId = `g-${Date.now()}`;
      const newGate: Gate = {
        id: gateId, name, orderIndex: pos - 1, status: GateStatus.BLOQUEADO,
        items: [{ id: `i-${Date.now()}`, gateId: gateId, title: `Concluir ${name}`, description: `Conclusão da etapa ${name}`, isCritical: true, status: ItemStatus.PENDENTE, notes: '', comments: [], attachments: [] }],
        budgetMaterial: 0, budgetLabor: 0, actualMaterial: 0, actualLabor: 0, durationDays: 10, actualDurationDays: 0, materials: [], services: []
      };
      setProjects(prev => prev.map(p => {
        if (p.id !== currentProjectId) return p;
        const newGates = [...p.gates];
        newGates.splice(pos - 1, 0, newGate);
        return { ...p, gates: updateGatesProgression(newGates) };
      }));
    }
    setShowNewGateModal(false);
  };

  const handleToggleAssignedUser = (userId: string) => {
    setAssignedUsers(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
  };

  // --- BI Logic ---
  const handleDragStart = (e: React.DragEvent, type: string, value: string) => {
    // Usando JSON em text/plain para garantir compatibilidade entre navegadores
    e.dataTransfer.setData("text/plain", JSON.stringify({ type, value }));
    e.dataTransfer.effectAllowed = "copy";
    setIsDragging(true);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent, target: 'dimension' | 'metric') => {
    e.preventDefault();
    try {
      const raw = e.dataTransfer.getData("text/plain");
      if (!raw) return;
      const { type, value } = JSON.parse(raw);
      
      if (type === target) {
        setBiConfig(prev => ({ ...prev, [target]: value }));
      }
    } catch (err) {
      console.error("Erro ao soltar:", err);
    }
  };

  // Permite soltar diretamente no gráfico para configuração inteligente
  const handleSmartDrop = (e: React.DragEvent) => {
    e.preventDefault();
    try {
        const raw = e.dataTransfer.getData("text/plain");
        if (!raw) return;
        const { type, value } = JSON.parse(raw);
        if (type === 'dimension' || type === 'metric') {
            setBiConfig(prev => ({ ...prev, [type]: value }));
        }
    } catch (err) { console.error(err); }
  };

  const allowDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };

  const renderBiChart = () => {
    if (!currentProject || !biConfig.dimension || !biConfig.metric) {
      return (
        <div className="h-64 flex flex-col items-center justify-center text-slate-300 border-2 border-dashed border-slate-200 rounded-3xl m-4">
          <BarChart3 size={48} className="mb-2 opacity-50"/>
          <p className="font-bold text-sm text-center px-4">
            Arraste campos para os eixos X/Y ou solte aqui para gerar o gráfico
          </p>
        </div>
      );
    }

    let dataPoints: { label: string, value: number, color?: string }[] = [];
    let chartType = biConfig.chartType;

    // Data Processing Logic
    if (biConfig.dimension === 'Etapas (Gates)') {
      if (biConfig.metric === 'Orçamento (R$)') {
        dataPoints = currentProject.gates.map(g => ({ label: g.name, value: g.budgetMaterial + g.budgetLabor }));
        chartType = 'bar';
      } else if (biConfig.metric === 'Duração (Dias)') {
        dataPoints = currentProject.gates.map(g => ({ label: g.name, value: g.durationDays }));
        chartType = 'bar';
      } else if (biConfig.metric === 'Status') {
        const counts: Record<string, number> = {};
        currentProject.gates.forEach(g => counts[g.status] = (counts[g.status] || 0) + 1);
        dataPoints = Object.entries(counts).map(([k, v]) => ({ label: k, value: v }));
        chartType = 'pie';
      }
    } else if (biConfig.dimension === 'Riscos') {
      if (biConfig.metric === 'Severidade') {
         const counts: Record<string, number> = {};
         currentProject.risks.forEach(r => counts[r.severity] = (counts[r.severity] || 0) + 1);
         dataPoints = Object.entries(counts).map(([k, v]) => ({ label: k, value: v, color: k === 'Alto' ? '#f43f5e' : k === 'Médio' ? '#f59e0b' : '#10b981' }));
         chartType = 'pie';
      } else if (biConfig.metric === 'Status') {
         const counts: Record<string, number> = {};
         currentProject.risks.forEach(r => counts[r.status] = (counts[r.status] || 0) + 1);
         dataPoints = Object.entries(counts).map(([k, v]) => ({ label: k, value: v }));
         chartType = 'pie';
      } else if (biConfig.metric === 'Contagem') {
         // Count risks per phase
         const counts: Record<string, number> = {};
         currentProject.risks.forEach(r => counts[r.phase] = (counts[r.phase] || 0) + 1);
         dataPoints = Object.entries(counts).map(([k, v]) => ({ label: k, value: v }));
         chartType = 'bar';
      }
    } else if (biConfig.dimension === 'Cômodos') {
        if (biConfig.metric === 'Contagem') {
            const counts: Record<string, number> = {};
            currentProject.roomsList.forEach(r => counts[r.type] = (counts[r.type] || 0) + 1);
            dataPoints = Object.entries(counts).map(([k, v]) => ({ label: k, value: v }));
            chartType = 'bar';
        }
    }

    if (dataPoints.length === 0) return <div className="h-64 flex items-center justify-center text-slate-400 font-bold">Sem dados para essa combinação</div>;

    // Simple Renderers
    if (chartType === 'bar') {
      const max = Math.max(...dataPoints.map(d => d.value));
      return (
        <div className="h-64 flex items-end gap-2 px-4 py-6 overflow-x-auto">
          {dataPoints.map((d, i) => (
            <div key={i} className="flex flex-col items-center flex-1 min-w-[60px] group">
              <div className="text-[10px] font-black text-slate-500 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                 {d.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div 
                className="w-full bg-indigo-500 rounded-t-lg hover:bg-indigo-600 transition-all relative"
                style={{ height: `${(d.value / max) * 100}%` }}
              ></div>
              <p className="text-[9px] font-bold text-slate-400 mt-2 text-center truncate w-full" title={d.label}>{d.label}</p>
            </div>
          ))}
        </div>
      );
    } 
    
    if (chartType === 'pie') {
        const total = dataPoints.reduce((acc, curr) => acc + curr.value, 0);
        let accumulatedAngle = 0;
        
        // CSS Conic Gradient generator
        const gradientSegments = dataPoints.map((d, i) => {
            const start = accumulatedAngle;
            const percentage = (d.value / total) * 100;
            const end = start + percentage;
            accumulatedAngle = end;
            // Generate distinct colors if not provided
            const color = d.color || `hsl(${(i * 360) / dataPoints.length}, 70%, 60%)`;
            return `${color} ${start}% ${end}%`;
        }).join(', ');

        return (
            <div className="h-64 flex items-center justify-center gap-8">
                <div 
                    className="w-40 h-40 rounded-full shadow-inner"
                    style={{ background: `conic-gradient(${gradientSegments})` }}
                ></div>
                <div className="space-y-2">
                    {dataPoints.map((d, i) => (
                        <div key={i} className="flex items-center gap-2">
                            <div 
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: d.color || `hsl(${(i * 360) / dataPoints.length}, 70%, 60%)` }}
                            ></div>
                            <span className="text-xs font-bold text-slate-600">{d.label} ({d.value})</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return null;
  };

  // --- RENDERS ---

  if (currentScreen === 'auth') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-900">
        <div className="w-full max-w-md">
          <div className="bg-indigo-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-xl mx-auto mb-8">
            <Lock size={32} />
          </div>
          <Card className="flex flex-col">
            <h2 className="text-2xl font-black mb-6 flex items-center gap-2 text-slate-800"><LogIn size={24}/> Acessar Painel</h2>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">E-mail</label>
                <input name="email" type="email" required placeholder="exemplo@email.com" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-300"/>
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase ml-2 mb-1 block">Senha</label>
                <input name="password" type="password" required placeholder="••••••••" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-300"/>
              </div>
              <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl hover:bg-indigo-700 transition-all mt-2">Entrar</button>
            </form>
            <div className="mt-6 pt-6 border-t border-slate-100 text-center">
              <button onClick={() => setCurrentScreen('register')} className="text-sm font-black text-indigo-600 hover:text-indigo-800 transition-all flex items-center justify-center gap-1 mx-auto">
                <UserPlus size={16}/> Criar nova conta
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (currentScreen === 'register') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-900">
        <div className="w-full max-w-md">
          <header className="flex items-center gap-2 mb-8">
            <button onClick={() => setCurrentScreen('auth')} className="p-2 bg-white rounded-xl shadow-sm"><ArrowLeft size={20}/></button>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">Novo Cadastro</h2>
          </header>
          <Card>
            <form onSubmit={handleRegister} className="space-y-4">
              <input name="name" required placeholder="Nome Completo" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none"/>
              <input name="email" type="email" required placeholder="E-mail" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none"/>
              <input name="password" type="password" required placeholder="Senha" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none"/>
              <select name="role" required className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-900 outline-none">
                {Object.values(UserRole).map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl mt-4">Criar Conta</button>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  if (currentScreen === 'landing') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center text-slate-900">
        <div className="absolute top-6 right-6 flex items-center gap-4">
           <div className="text-right hidden sm:block">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{currentUser?.role}</p>
              <p className="text-sm font-bold text-slate-800">{currentUser?.name}</p>
           </div>
           <button onClick={handleLogout} className="p-3 bg-slate-100 text-slate-500 rounded-2xl hover:bg-rose-50 hover:text-rose-600 transition-all">
             <LogOut size={18}/>
           </button>
        </div>
        <div className="w-full max-w-lg">
          <div className="bg-indigo-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-xl mx-auto mb-8">
            <HardHat size={32} />
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter mb-4">ObraAnalítica</h1>
          <p className="text-slate-500 font-medium mb-12 text-lg">Centralize a gestão, cronograma e riscos em um só lugar.</p>
          <div className="space-y-4">
            <button onClick={() => { setFormData({ ...formData, name: '', startDate: new Date().toISOString().split('T')[0] }); setAssignedUsers(['u1', 'u2']); setCurrentScreen('input'); setActiveTab('dashboard'); }} className="w-full bg-indigo-600 text-white font-black py-5 rounded-3xl shadow-xl flex items-center justify-center gap-2">
              <PlusCircle size={22} /> Criar Novo Projeto
            </button>
            <button onClick={() => { setCurrentScreen('projectList'); setActiveTab('dashboard'); }} className="w-full bg-slate-100 text-slate-600 font-bold py-5 rounded-3xl flex items-center justify-center gap-2">
              <Building2 size={22} /> Meus Projetos
            </button>
            {isMasterAdmin && (
              <button onClick={() => { setActiveTab('users_management'); setCurrentScreen('dashboard'); setCurrentProjectId(null); }} className="w-full bg-emerald-50 text-emerald-700 font-black py-5 rounded-3xl flex items-center justify-center gap-2">
                <UserCog size={22} /> Gerenciar Equipe
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Se estivermos em uma tela de projeto (dashboard e etc) ou Gerenciamento de Usuários
  if (currentScreen === 'dashboard' || activeTab === 'users_management') {
    return (
      <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
        <aside className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-6 border-b border-slate-100 flex items-center gap-2">
            <HardHat className="text-indigo-600" size={24} />
            <h1 className="font-black text-lg tracking-tighter">ObraAnalitica</h1>
          </div>
          <nav className="flex-1 p-4 space-y-1">
            {currentProjectId ? (
              <>
                <SidebarItem icon={LayoutDashboard} label="Resumo" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
                <SidebarItem icon={DoorOpen} label="Cômodos" active={activeTab === 'rooms'} onClick={() => setActiveTab('rooms')} />
                <SidebarItem icon={CheckSquare} label="Cronograma" active={activeTab === 'checklist'} onClick={() => setActiveTab('checklist')} />
                <SidebarItem icon={AlertTriangle} label="Riscos" active={activeTab === 'risks'} onClick={() => setActiveTab('risks')} />
                <SidebarItem icon={FileEdit} label="Mudanças" active={activeTab === 'changes'} onClick={() => setActiveTab('changes')} />
                <SidebarItem icon={Settings} label="Configurações" active={showEditModal} onClick={() => { setFormData({ ...currentProject! }); setAssignedUsers(currentProject!.assignedUserIds); setShowEditModal(true); }} />
              </>
            ) : null}
            {isMasterAdmin && (
              <SidebarItem icon={UserCog} label="Equipe" active={activeTab === 'users_management'} onClick={() => setActiveTab('users_management')} />
            )}
            <SidebarItem icon={ArrowLeft} label="Voltar" active={false} onClick={() => { setCurrentProjectId(null); setCurrentScreen('landing'); setActiveTab('dashboard'); }} />
          </nav>
        </aside>

        <main className="flex-1 p-4 md:p-8 overflow-y-auto max-h-screen">
          {activeTab === 'users_management' ? (
            <div className="space-y-6">
              <header className="flex justify-between items-center">
                <h2 className="text-2xl font-black">Gerenciamento de Equipe</h2>
                <button onClick={() => setShowUserModal(true)} className="bg-emerald-600 text-white px-5 py-3 rounded-2xl font-black text-xs shadow-lg hover:bg-emerald-700 flex items-center gap-2">
                  <PlusCircle size={16}/> Novo Usuário
                </button>
              </header>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {users.map(u => (
                  <Card key={u.id} className="relative group">
                    <div className="flex items-center gap-4">
                      <div className="bg-slate-100 p-4 rounded-2xl text-slate-400">
                        <UserIcon size={24}/>
                      </div>
                      <div className="flex-1">
                        <h4 className="font-black text-slate-800">{u.name}</h4>
                        <p className="text-xs text-slate-400">{u.email}</p>
                        <Badge color={u.role === UserRole.ADMIN ? 'red' : 'indigo'}>{u.role}</Badge>
                      </div>
                    </div>
                    {u.email !== 'igc.matrix@gmail.com' && (
                      <div className="mt-4 pt-4 border-t border-slate-50 flex gap-2">
                        <button onClick={() => setShowUserModal(u)} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"><Pencil size={18}/></button>
                        <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-all"><Trash2 size={18}/></button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          ) : currentProject ? (
            <div className="space-y-6">
              <header className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-black tracking-tight">{currentProject.name}</h2>
                  <Badge color="indigo">v{currentProject.baselineVersion}</Badge>
                </div>
              </header>

              {activeTab === 'dashboard' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase">Orçamento Atual</p>
                      <p className="text-2xl font-black text-indigo-600">R$ {currentProject.budgetCurrent.toLocaleString()}</p>
                    </Card>
                    <Card className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase">Status Geral</p>
                      <p className="text-2xl font-black text-emerald-500">{(currentProject.gates.filter(g => g.status === GateStatus.CONCLUIDO).length / currentProject.gates.length * 100).toFixed(0)}%</p>
                    </Card>
                    <Card className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase">Riscos Ativos</p>
                      <p className="text-2xl font-black text-rose-500">{currentProject.risks.filter(r => r.status === RiskStatus.ABERTO).length}</p>
                    </Card>
                  </div>

                  {/* BI Dashboard Builder */}
                  <div className="bg-slate-100 rounded-[2rem] p-6">
                    <header className="flex items-center justify-between mb-6">
                       <h3 className="text-xl font-black text-slate-800 flex items-center gap-2"><BarChart3 size={20}/> BI Studio</h3>
                       <button onClick={() => setBiConfig({dimension: null, metric: null, chartType: 'bar'})} className="text-xs font-bold text-slate-500 hover:text-indigo-600">Limpar Painel</button>
                    </header>
                    
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                       {/* Sidebar: Fields */}
                       <div className="md:col-span-3 space-y-4">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Dimensões (Agrupar)</p>
                          {['Etapas (Gates)', 'Riscos', 'Cômodos'].map(item => (
                             <div 
                                key={item} 
                                draggable={true} 
                                onDragStart={(e) => handleDragStart(e, 'dimension', item)}
                                onDragEnd={handleDragEnd}
                                className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3 cursor-grab active:cursor-grabbing hover:border-indigo-400 transition-all"
                             >
                                <GripVertical size={14} className="text-slate-300"/>
                                <span className="text-xs font-bold text-slate-700">{item}</span>
                             </div>
                          ))}
                          
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mt-6">Métricas (Analisar)</p>
                          {['Orçamento (R$)', 'Duração (Dias)', 'Status', 'Severidade', 'Contagem', 'Impacto Financeiro'].map(item => (
                             <div 
                                key={item} 
                                draggable={true} 
                                onDragStart={(e) => handleDragStart(e, 'metric', item)}
                                onDragEnd={handleDragEnd}
                                className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3 cursor-grab active:cursor-grabbing hover:border-emerald-400 transition-all"
                             >
                                <GripVertical size={14} className="text-slate-300"/>
                                <span className="text-xs font-bold text-slate-700">{item}</span>
                             </div>
                          ))}
                       </div>

                       {/* Canvas: Drop Zones & Chart */}
                       <div className="md:col-span-9 space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                             {/* Dimension Zone */}
                             <div 
                                onDragOver={allowDrop} 
                                onDrop={(e) => handleDrop(e, 'dimension')}
                                className={`p-4 rounded-2xl border-2 border-dashed transition-all flex items-center justify-center gap-2 ${biConfig.dimension ? 'bg-indigo-50 border-indigo-200' : isDragging ? 'bg-indigo-50/50 border-indigo-200' : 'bg-slate-50 border-slate-200'}`}
                             >
                                {biConfig.dimension ? (
                                   <>
                                     <Layers size={18} className="text-indigo-600"/>
                                     <span className="font-black text-indigo-800">{biConfig.dimension}</span>
                                   </>
                                ) : (
                                   <span className="text-xs font-bold text-slate-400">Arraste uma Dimensão (Eixo X)</span>
                                )}
                             </div>

                             {/* Metric Zone */}
                             <div 
                                onDragOver={allowDrop} 
                                onDrop={(e) => handleDrop(e, 'metric')}
                                className={`p-4 rounded-2xl border-2 border-dashed transition-all flex items-center justify-center gap-2 ${biConfig.metric ? 'bg-emerald-50 border-emerald-200' : isDragging ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}
                             >
                                {biConfig.metric ? (
                                   <>
                                     <TrendingUp size={18} className="text-emerald-600"/>
                                     <span className="font-black text-emerald-800">{biConfig.metric}</span>
                                   </>
                                ) : (
                                   <span className="text-xs font-bold text-slate-400">Arraste uma Métrica (Eixo Y)</span>
                                )}
                             </div>
                          </div>

                          {/* Chart Render Area */}
                          <Card 
                            className={`min-h-[300px] flex flex-col relative transition-all ${isDragging ? 'ring-2 ring-indigo-100 ring-offset-2' : ''}`}
                            onDragOver={allowDrop}
                            onDrop={handleSmartDrop}
                          >
                             {renderBiChart()}
                             {biConfig.dimension && biConfig.metric && (
                                <div className="absolute top-4 right-4 flex bg-slate-100 rounded-lg p-1">
                                    <button onClick={() => setBiConfig(p => ({...p, chartType: 'bar'}))} className={`p-2 rounded-md ${biConfig.chartType === 'bar' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}><BarChart4 size={16}/></button>
                                    <button onClick={() => setBiConfig(p => ({...p, chartType: 'pie'}))} className={`p-2 rounded-md ${biConfig.chartType === 'pie' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}><PieChart size={16}/></button>
                                </div>
                             )}
                          </Card>
                       </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'rooms' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {currentProject.roomsList.map(room => (
                    <Card key={room.id} className="space-y-4">
                      <input className="w-full font-black text-slate-800 outline-none" value={room.name} onChange={e => handleUpdateRoom(room.id, { name: e.target.value })}/>
                      <div className="grid grid-cols-2 gap-2">
                        <select className="text-xs p-2 bg-slate-50 rounded-xl" value={room.type} onChange={e => handleUpdateRoom(room.id, { type: e.target.value as RoomType })}>
                          {Object.values(RoomType).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select className="text-xs p-2 bg-slate-50 rounded-xl" value={room.floor} onChange={e => handleUpdateRoom(room.id, { floor: parseInt(e.target.value) })}>
                          {Array.from({ length: currentProject.floors }).map((_, i) => <option key={i+1} value={i+1}>{i+1}º Pav.</option>)}
                        </select>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {activeTab === 'checklist' && (
                <div className="space-y-6">
                  {currentProject.gates.map(g => (
                    <div key={g.id} className={`space-y-3 ${g.status === GateStatus.BLOQUEADO ? 'opacity-40 grayscale pointer-events-none' : ''}`}>
                      <Badge color={g.status === GateStatus.CONCLUIDO ? 'green' : 'indigo'}>{g.name}</Badge>
                      <div className="space-y-2">
                        {g.items.map(it => (
                          <Card key={it.id} className="flex items-center justify-between p-4">
                            <div className="flex items-center gap-4">
                              <button onClick={() => handleToggleItem(g.id, it.id)} className={`w-7 h-7 rounded-xl flex items-center justify-center border-2 ${it.status === ItemStatus.CONCLUIDO ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-200'}`}>
                                {it.status === ItemStatus.CONCLUIDO && <Check size={16}/>}
                              </button>
                              <div onClick={() => { setSelectedItem(it); setLocalItemNotes(it.notes); setShowItemModal(true); }} className="cursor-pointer">
                                <p className={`font-bold text-sm ${it.status === ItemStatus.CONCLUIDO ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{it.title} {it.isCritical && <span className="text-rose-500 font-black">★</span>}</p>
                                <span className="text-[10px] text-indigo-400 font-bold uppercase">{it.comments.length} comentários</span>
                              </div>
                            </div>
                            <ChevronRight size={16} className="text-slate-300"/>
                          </Card>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'risks' && (
                <div className="space-y-6">
                  <header className="flex justify-between items-center">
                    <button onClick={generateRisksWithAI} disabled={isGeneratingRisks} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-black shadow-lg disabled:opacity-50 flex items-center gap-2">
                      <Sparkles size={16}/> Analisar com IA
                    </button>
                    <button onClick={() => setShowRiskModal(true)} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:border-indigo-600 transition-all"><PlusCircle size={20}/></button>
                  </header>
                  <div className="space-y-4">
                    {currentProject.risks.map(r => (
                      <Card key={r.id} className="flex items-center gap-6">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-black ${r.severity === RiskSeverity.ALTO ? 'bg-rose-500' : 'bg-amber-500'}`}>{r.score}</div>
                        <div className="flex-1">
                          <h4 className="font-black">{r.title}</h4>
                          <p className="text-xs text-slate-500">{r.description}</p>
                        </div>
                        <Badge color="slate">{r.status}</Badge>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'changes' && (
                <div className="space-y-6">
                  <header className="flex justify-between items-center">
                    <h3 className="text-xl font-black">Requisições de Mudança</h3>
                    <button onClick={() => setShowChangeModal(true)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-black">Nova Mudança</button>
                  </header>
                  <div className="space-y-4">
                    {currentProject.changes.map(c => (
                      <Card key={c.id} className="flex justify-between items-start">
                        <div>
                          <h4 className="font-black">{c.title}</h4>
                          <p className="text-sm text-slate-500">{c.description}</p>
                          <div className="mt-3 flex gap-3">
                            <Badge color="red">R$ {c.impactCostValue.toLocaleString()}</Badge>
                            <Badge color="amber">+{c.impactTimeDays} dias</Badge>
                          </div>
                        </div>
                        {!c.approved && currentUser?.role === UserRole.ADMIN && (
                          <button onClick={() => handleApproveChange(c.id)} className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-[10px] font-black uppercase">Aprovar</button>
                        )}
                        {c.approved && <Badge color="green">Aprovada</Badge>}
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Modais de Usuário */}
          {showUserModal && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4 text-slate-900">
              <div className="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-black text-slate-800">
                    {typeof showUserModal === 'object' ? 'Editar Usuário' : 'Novo Usuário'}
                  </h3>
                  <button onClick={() => setShowUserModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X/></button>
                </div>
                <form onSubmit={typeof showUserModal === 'object' ? handleUpdateUser : handleRegister} className="space-y-4">
                  <input name="name" required placeholder="Nome Completo" defaultValue={typeof showUserModal === 'object' ? showUserModal.name : ''} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                  <input name="email" type="email" required placeholder="E-mail" defaultValue={typeof showUserModal === 'object' ? showUserModal.email : ''} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                  <input name="password" type="password" placeholder={typeof showUserModal === 'object' ? 'Nova Senha (opcional)' : 'Senha'} required={typeof showUserModal !== 'object'} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                  <select name="role" required className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none" defaultValue={typeof showUserModal === 'object' ? showUserModal.role : UserRole.DONO}>
                    {Object.values(UserRole).map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl mt-4">
                    {typeof showUserModal === 'object' ? 'Salvar Alterações' : 'Criar Conta'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Modal Item Detalhado */}
          {showItemModal && selectedItem && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[210] flex items-center justify-center p-4">
              <div className="bg-white rounded-[2.5rem] w-full max-w-2xl p-8 shadow-2xl max-h-[90vh] overflow-y-auto text-slate-900">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-black">{selectedItem.title}</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase">{selectedItem.description}</p>
                  </div>
                  <button onClick={() => setShowItemModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X/></button>
                </div>
                <div className="space-y-6">
                  <textarea className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 text-sm h-32 outline-none" value={localItemNotes} onChange={e => setLocalItemNotes(e.target.value)} placeholder="Notas técnicas..."/>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase text-slate-400">Comentários</label>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                      {selectedItem.comments.map(c => (
                        <div key={c.id} className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                          <div className="flex justify-between mb-1 font-black text-indigo-600 uppercase text-[8px]"><span>{c.author}</span><span>{new Date(c.createdAt).toLocaleDateString()}</span></div>
                          <p>{c.text}</p>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input type="text" value={newCommentText} onChange={e => setNewCommentText(e.target.value)} placeholder="Escreva aqui..." className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 text-xs font-bold outline-none"/>
                      <button onClick={handleAddComment} className="p-3 bg-indigo-600 text-white rounded-xl shadow-lg"><Send size={16}/></button>
                    </div>
                  </div>
                  <button onClick={handleSaveItemNotes} className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all">
                    <Save size={18}/> Salvar Detalhes
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Editar Projeto */}
          {showEditModal && currentProject && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[220] flex items-center justify-center p-4 overflow-y-auto text-slate-900">
              <div className="bg-white rounded-[2.5rem] w-full max-w-2xl p-8 shadow-2xl my-8">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-black">Configurações do Projeto</h2>
                  <button onClick={() => setShowEditModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X/></button>
                </div>
                <form onSubmit={handleUpdateProjectSettings} className="space-y-6">
                  <input className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 font-black text-lg outline-none" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}/>
                  <div className="grid grid-cols-2 gap-4">
                    <input type="number" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.area} onChange={e => setFormData({...formData, area: parseFloat(e.target.value)})}/>
                    <input type="date" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})}/>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <input type="number" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.floors} onChange={e => setFormData({...formData, floors: parseInt(e.target.value)})}/>
                    <input type="number" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.rooms} onChange={e => setFormData({...formData, rooms: parseInt(e.target.value)})}/>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.values(ProjectStandard).map(s => (
                      <button key={s} type="button" onClick={() => setFormData({...formData, standard: s})} className={`p-3 rounded-xl border-2 font-black text-[10px] uppercase transition-all ${formData.standard === s ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-50 bg-slate-50 text-slate-400'}`}>{s}</button>
                    ))}
                  </div>
                  <div className="pt-4 border-t border-slate-100">
                    <label className="text-[10px] font-black uppercase text-slate-400 mb-3 block">Equipe do Projeto</label>
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
                      {users.filter(u => u.id !== currentUser?.id).map(u => (
                        <button key={u.id} type="button" onClick={() => handleToggleAssignedUser(u.id)} className={`flex items-center justify-between p-3 rounded-xl border-2 text-left transition-all ${assignedUsers.includes(u.id) ? 'border-indigo-600 bg-indigo-50' : 'border-slate-50 bg-slate-50'}`}>
                          <span className="text-xs font-bold">{u.name}</span>
                          {assignedUsers.includes(u.id) && <Check size={14} className="text-indigo-600"/>}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center gap-3">
                    <Info className="text-indigo-500" size={24}/>
                    <p className="text-xs font-bold text-indigo-800">
                      Alterações no padrão ou área recalcularão o orçamento e prazo, mantendo o progresso dos gates. Mudanças em cômodos resetarão a lista de ambientes.
                    </p>
                  </div>
                  <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl flex items-center justify-center gap-2">
                    <Save size={20}/> Salvar Configurações
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Modal Nova Mudança */}
          {showChangeModal && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[220] flex items-center justify-center p-4 text-slate-900">
              <div className="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-black">Nova Mudança</h3>
                  <button onClick={() => setShowChangeModal(false)} className="p-2 hover:bg-slate-100 rounded-xl"><X/></button>
                </div>
                <form onSubmit={handleAddChangeRequest} className="space-y-4">
                  <input name="title" required placeholder="Título da Mudança" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                  <textarea name="description" placeholder="Descrição" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none h-24"/>
                  <div className="grid grid-cols-2 gap-2">
                    <input name="cost" type="number" step="0.01" placeholder="Impacto R$" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                    <input name="days" type="number" placeholder="Dias +" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none"/>
                  </div>
                  <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl mt-4">Solicitar</button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // --- Caso de criação de novo projeto (input) ---
  if (currentScreen === 'input') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center p-6 pb-20 overflow-y-auto text-slate-900">
        <div className="w-full max-w-2xl">
          <header className="flex items-center gap-4 mb-8">
            <button onClick={() => setCurrentScreen('landing')} className="p-2 bg-white rounded-xl shadow-sm"><ArrowLeft size={20}/></button>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">Novo Projeto de Obra</h2>
          </header>
          <Card className="space-y-6">
            <input type="text" placeholder="Nome do Projeto" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 font-black text-lg text-slate-900 outline-none" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}/>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setFormData({...formData, type: ProjectType.CONSTRUCAO})} className={`p-4 rounded-2xl border-2 font-bold ${formData.type === ProjectType.CONSTRUCAO ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-100 bg-slate-50 text-slate-400'}`}>Construção</button>
              <button onClick={() => setFormData({...formData, type: ProjectType.REFORMA})} className={`p-4 rounded-2xl border-2 font-bold ${formData.type === ProjectType.REFORMA ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-100 bg-slate-50 text-slate-400'}`}>Reforma</button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Object.values(ProjectStandard).map(s => (
                <button key={s} onClick={() => setFormData({...formData, standard: s})} className={`p-3 rounded-xl border-2 font-bold text-[10px] uppercase ${formData.standard === s ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-50 bg-slate-50 text-slate-400'}`}>{s}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <input type="number" placeholder="Largura Lote" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.lotWidth} onChange={e => setFormData({...formData, lotWidth: parseFloat(e.target.value)})}/>
              <input type="number" placeholder="Comprimento Lote" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.lotLength} onChange={e => setFormData({...formData, lotLength: parseFloat(e.target.value)})}/>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <input type="number" placeholder="Área (m²)" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.area} onChange={e => setFormData({...formData, area: parseFloat(e.target.value)})}/>
              <input type="date" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})}/>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <input type="number" placeholder="Pavimentos" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.floors} onChange={e => setFormData({...formData, floors: parseInt(e.target.value)})}/>
              <input type="number" placeholder="Cômodos" className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.rooms} onChange={e => setFormData({...formData, rooms: parseInt(e.target.value)})}/>
            </div>
            <select className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold" value={formData.method} onChange={e => setFormData({...formData, method: e.target.value as ConstructionMethod})}>
              {Object.values(ConstructionMethod).map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <div className="pt-4 border-t border-slate-100">
                <label className="text-[10px] font-black uppercase text-slate-400 mb-3 block">Equipe do Projeto</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
                    {users.filter(u => u.id !== currentUser?.id).map(u => (
                      <button key={u.id} onClick={() => handleToggleAssignedUser(u.id)} className={`flex items-center justify-between p-3 rounded-xl border-2 text-left transition-all ${assignedUsers.includes(u.id) ? 'border-indigo-600 bg-indigo-50' : 'border-slate-50 bg-slate-50'}`}>
                        <span className="text-xs font-bold text-slate-800">{u.name}</span>
                        {assignedUsers.includes(u.id) && <Check size={16} className="text-indigo-600"/>}
                      </button>
                    ))}
                </div>
            </div>
            <button onClick={handleStartCalculation} className="w-full bg-indigo-600 text-white font-black py-5 rounded-3xl shadow-xl mt-4 text-lg transition-all active:scale-[0.98]">Gerar Projeto Analítico</button>
          </Card>
        </div>
      </div>
    );
  }

  // --- Caso de resultado de cálculo ---
  if (currentScreen === 'result') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center p-6 text-slate-900">
        <div className="w-full max-w-xl text-center">
          <div className="bg-emerald-500 w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg mb-6 mx-auto"><Check size={24}/></div>
          <h2 className="text-2xl font-black mb-8">Estimativa Gerada</h2>
          <div className="grid grid-cols-1 gap-4 mb-8">
            <Card><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Custo Total</p><p className="text-3xl font-black text-indigo-600">R$ {calculation.totalCost.toLocaleString()}</p></Card>
            <Card><p className="text-[10px] font-black text-slate-400 uppercase mb-1">Prazo</p><p className="text-3xl font-black">{calculation.totalDays} dias</p></Card>
          </div>
          <button onClick={() => { setCurrentScreen('dashboard'); setActiveTab('dashboard'); }} className="w-full bg-slate-900 text-white font-black py-5 rounded-3xl shadow-xl">Confirmar e Abrir Dashboard</button>
        </div>
      </div>
    );
  }

  if (currentScreen === 'projectList') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center p-6 text-slate-900">
        <div className="w-full max-w-4xl">
          <header className="flex items-center gap-4 mb-8">
            <button onClick={() => setCurrentScreen('landing')} className="p-2 bg-white rounded-xl shadow-sm hover:bg-slate-100 transition-all">
              <ArrowLeft size={20}/>
            </button>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">Meus Projetos</h2>
          </header>

          {filteredProjects.length === 0 ? (
            <div className="text-center py-20 opacity-50">
              <Building2 size={48} className="mx-auto mb-4"/>
              <p className="font-bold text-lg">Nenhum projeto encontrado.</p>
              <button onClick={() => setCurrentScreen('input')} className="mt-4 text-indigo-600 font-black hover:underline">Criar meu primeiro projeto</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProjects.map(p => {
                 const progress = (p.gates.filter(g => g.status === GateStatus.CONCLUIDO).length / p.gates.length * 100).toFixed(0);
                 return (
                  <Card key={p.id} className="relative group hover:border-indigo-400 transition-all cursor-pointer" onClick={() => { setCurrentProjectId(p.id); setCurrentScreen('dashboard'); setActiveTab('dashboard'); }}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-xl font-black text-slate-800">{p.name}</h3>
                        <p className="text-xs text-slate-400 font-bold uppercase">{p.city || 'Local não definido'} • {new Date(p.startDate).toLocaleDateString()}</p>
                      </div>
                      <Badge color={parseInt(progress) === 100 ? 'green' : 'indigo'}>{progress}%</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-slate-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black text-slate-400 uppercase">Orçamento</p>
                        <p className="text-sm font-black text-slate-700">R$ {p.budgetCurrent.toLocaleString()}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black text-slate-400 uppercase">Prazo</p>
                        <p className="text-sm font-black text-slate-700">{Math.ceil((new Date(p.deadlineCurrent).getTime() - new Date().getTime()) / (1000 * 3600 * 24))} dias rest.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                      <div className="flex -space-x-2">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center text-[10px] font-black text-indigo-600">
                          {p.managerName.charAt(0)}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-400 ml-2">Gerente: {p.managerName}</span>
                    </div>
                    
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteProject(p.id); }}
                      className="absolute top-6 right-6 p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={18}/>
                    </button>
                  </Card>
                 );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}