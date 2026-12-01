import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Package,
  Users,
  CreditCard,
  DollarSign,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Search,
  RefreshCw,
  TrendingUp,
  Receipt,
  X,
  Zap,
  FileText,
  BookOpen,
  Scale,
  Inbox,
  Mail,
  Clock,
  Save,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  ArrowUpRight,
  Crown,
  Activity,
  BarChart3,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  SaaSUser,
  SaaSPlan,
  SaaSSubscription,
  SaaSPayment,
  PlanModule,
  PlatformPolicy,
  PolicySlug,
  UserInquiry,
  InquiryStatus,
} from '../types';
import { safeFetchJson } from '../utils/apiClient';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { adminPlanCreateSchema, policyUpdateSchema, formatZodFieldErrors } from '../schemas/validation';
import { Input } from './ui/input';
import { Select } from './ui/Select';
import { Tooltip } from './ui/Tooltip';

const AVAILABLE_MODULES: { id: PlanModule; label: string; desc: string }[] = [
  { id: 'subtitles_editor', label: 'Subtitles & Waveform Editor', desc: 'Timestamped Bengali subtitle editor' },
  { id: 'voice_recorder', label: 'Audio & Voice Recorder', desc: 'Upload audio files & direct browser recorder' },
  { id: 'youtube_seo', label: 'YouTube SEO & AI Metadata', desc: 'AI titles, descriptions, hashtags & chapters' },
  { id: 'thumbnail_canvas', label: '16:9 Thumbnail Studio', desc: 'Custom Bengali canvas & PNG export' },
  { id: 'advanced_export', label: 'Advanced Export (DOCX, JSON)', desc: 'Professional export formats for studios' },
  { id: 'batch_processing', label: 'Batch Transcription', desc: 'Multi-file queued audio processing' },
];

type AdminTabId =
  | 'overview'
  | 'plans'
  | 'users'
  | 'subscriptions'
  | 'payments'
  | 'inquiries'
  | 'policies';

interface SuperAdminPanelProps {
  isMobileSidebarOpen?: boolean;
  onCloseMobileSidebar?: () => void;
}

const ADMIN_PAGE_SIZE = 20;

function paginateList<T>(items: T[], page: number, pageSize = ADMIN_PAGE_SIZE): T[] {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

const PaginationControls: React.FC<{
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  compact?: boolean;
}> = ({
  currentPage,
  totalItems,
  pageSize = ADMIN_PAGE_SIZE,
  onPageChange,
  compact = false,
}) => {
  if (totalItems === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, safePage - 2);
  const endPage = Math.min(totalPages, startPage + 4);
  const adjustedStart = Math.max(1, endPage - 4);
  for (let p = adjustedStart; p <= endPage; p++) {
    pageNumbers.push(p);
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 text-xs text-[#9ca3af] ${
        compact ? 'pt-2.5 border-t border-[#24262c]' : 'pt-3 border-t border-[#282828]'
      }`}
    >
      <div className="font-mono tabular-nums text-[11px]">
        Showing <span className="text-[#e4e7ec] font-semibold">{startIdx}</span>–
        <span className="text-[#e4e7ec] font-semibold">{endIdx}</span> of{' '}
        <span className="text-[#e4e7ec] font-semibold">{totalItems}</span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="h-7 px-2 rounded-lg bg-[#141416] hover:bg-[#23262c] border border-[#282828] text-[#d0d5dd] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {!compact && <span>Prev</span>}
        </button>

        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`h-7 min-w-[28px] px-2 rounded-lg font-mono text-[11px] font-semibold border transition-colors cursor-pointer ${
              p === safePage
                ? 'bg-[#1db954]/15 text-[#4cc37c] border-[#1db954]/40'
                : 'bg-[#141416] hover:bg-[#23262c] text-[#9ca3af] hover:text-[#e4e7ec] border-[#282828]'
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="h-7 px-2 rounded-lg bg-[#141416] hover:bg-[#23262c] border border-[#282828] text-[#d0d5dd] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer transition-colors"
        >
          {!compact && <span>Next</span>}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({
  isMobileSidebarOpen = false,
  onCloseMobileSidebar,
}) => {
  const { token } = useAuth();
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabId>('overview');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [overviewChartMetric, setOverviewChartMetric] = useState<'revenue' | 'signups'>('revenue');
  const [overviewUserFilter, setOverviewUserFilter] = useState<'all' | 'active' | 'low_credits'>('all');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);

  // Data States
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [usersList, setUsersList] = useState<SaaSUser[]>([]);
  const [subscriptionsList, setSubscriptionsList] = useState<SaaSSubscription[]>([]);
  const [paymentsList, setPaymentsList] = useState<SaaSPayment[]>([]);
  const [analytics, setAnalytics] = useState<{
    totalRevenue: number;
    mrr: number;
    activeSubscribersCount: number;
    totalTransactions: number;
  }>({ totalRevenue: 0, mrr: 0, activeSubscribersCount: 0, totalTransactions: 0 });

  // User Inquiries State
  const [inquiriesList, setInquiriesList] = useState<UserInquiry[]>([]);
  const [inquiryCounts, setInquiryCounts] = useState<{
    total: number;
    unread: number;
    inReview: number;
    resolved: number;
  }>({ total: 0, unread: 0, inReview: 0, resolved: 0 });
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [selectedInquiryId, setSelectedInquiryId] = useState<number | null>(null);
  const [inquiryNotesDraft, setInquiryNotesDraft] = useState('');
  const [isUpdatingInquiry, setIsUpdatingInquiry] = useState(false);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<number | null>(null);

  // Legal Policies State
  const [policiesList, setPoliciesList] = useState<PlatformPolicy[]>([]);
  const [selectedPolicySlug, setSelectedPolicySlug] = useState<PolicySlug>('terms');
  const [policyTitleInput, setPolicyTitleInput] = useState<string>('');
  const [policyContentInput, setPolicyContentInput] = useState<string>('');
  const [isSavingPolicy, setIsSavingPolicy] = useState<boolean>(false);
  const [policyFormErrors, setPolicyFormErrors] = useState<Record<string, string>>({});
  const [policyPreviewMode, setPolicyPreviewMode] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // User Filter & Search
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Subscriptions & Payments Search
  const [subscriptionSearch, setSubscriptionSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');

  // Pagination States (20 items initially per full list section)
  const [usersPage, setUsersPage] = useState(1);
  const [subscriptionsPage, setSubscriptionsPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [inquiriesPage, setInquiriesPage] = useState(1);

  // Plan Modal & Delete Confirmation Modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaaSPlan | null>(null);
  const [planToDelete, setPlanToDelete] = useState<SaaSPlan | null>(null);
  const [isDeletingPlan, setIsDeletingPlan] = useState(false);
  const [planForm, setPlanForm] = useState<{
    name: string;
    description: string;
    priceBdt: number;
    priceUsd: number;
    interval: 'monthly' | 'yearly';
    creditsGranted: number;
    featuresText: string;
    modules: PlanModule[];
  }>({
    name: '',
    description: '',
    priceBdt: 999,
    priceUsd: 10,
    interval: 'monthly',
    creditsGranted: 300,
    featuresText: 'SRT & TXT Subtitle Export\nAI YouTube Title & Chapters\n16:9 HD Thumbnail Studio',
    modules: ['subtitles_editor', 'voice_recorder'],
  });
  const [planFormErrors, setPlanFormErrors] = useState<Record<string, string>>({});

  // Credit Adjustment Modal
  const [selectedUserForCredit, setSelectedUserForCredit] = useState<SaaSUser | null>(null);
  const [bonusCreditsInput, setBonusCreditsInput] = useState<number>(60);

  // Fetch all admin data from PostgreSQL
  const fetchAdminData = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [resPlans, resUsers, resSubs, resPayments, resPolicies, resInquiries] = await Promise.all([
        safeFetchJson<{ success: boolean; data: SaaSPlan[] }>('/api/admin/plans', { headers }),
        safeFetchJson<{ success: boolean; data: SaaSUser[] }>('/api/admin/users', { headers }),
        safeFetchJson<{ success: boolean; data: SaaSSubscription[] }>('/api/admin/subscriptions', { headers }),
        safeFetchJson<{ success: boolean; data: SaaSPayment[]; analytics?: any }>('/api/admin/payments', { headers }),
        safeFetchJson<{ success: boolean; data: PlatformPolicy[] }>('/api/policies'),
        safeFetchJson<{
          success: boolean;
          data: UserInquiry[];
          counts?: { total: number; unread: number; inReview: number; resolved: number };
        }>('/api/admin/inquiries', { headers }),
      ]);

      if (resPlans.ok && resPlans.data?.success && resPlans.data.data) {
        setPlans(resPlans.data.data);
      }
      if (resUsers.ok && resUsers.data?.success && resUsers.data.data) {
        setUsersList(resUsers.data.data);
      }
      if (resSubs.ok && resSubs.data?.success && resSubs.data.data) {
        setSubscriptionsList(resSubs.data.data);
      }
      if (resPayments.ok && resPayments.data?.success && resPayments.data.data) {
        setPaymentsList(resPayments.data.data);
        if (resPayments.data.analytics) setAnalytics(resPayments.data.analytics);
      }
      if (resPolicies.ok && resPolicies.data?.success && resPolicies.data.data) {
        setPoliciesList(resPolicies.data.data);
        const current = resPolicies.data.data.find((p) => p.slug === selectedPolicySlug);
        if (current) {
          setPolicyTitleInput(current.title);
          setPolicyContentInput(current.content);
        }
      }
      if (resInquiries.ok && resInquiries.data?.success && resInquiries.data.data) {
        const rows = resInquiries.data.data;
        setInquiriesList(rows);
        setInquiryCounts(
          resInquiries.data.counts || {
            total: rows.length,
            unread: rows.filter((r) => r.status === 'unread').length,
            inReview: rows.filter((r) => r.status === 'in_review').length,
            resolved: rows.filter((r) => r.status === 'resolved').length,
          }
        );
        const activeTarget =
          rows.find((r) => r.id === selectedInquiryId) || rows[0] || null;
        setSelectedInquiryId(activeTarget ? activeTarget.id : null);
        setInquiryNotesDraft(activeTarget ? activeTarget.adminNotes || '' : '');
      }
    } catch (err) {
      console.warn('Admin data load warning:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [token]);

  const showNotification = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 3000);
  };

  // Plan Handlers (Validated with Zod adminPlanCreateSchema)
  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanFormErrors({});

    const featuresList = planForm.featuresText.split('\n').map((f) => f.trim()).filter(Boolean);

    const parse = adminPlanCreateSchema.safeParse({
      name: planForm.name,
      description: planForm.description,
      priceBdt: Number(planForm.priceBdt || planForm.priceUsd * 110),
      priceUsd: Number(planForm.priceUsd),
      interval: planForm.interval,
      creditsGranted: Number(planForm.creditsGranted),
      features: featuresList,
      modules: planForm.modules,
    });

    if (!parse.success) {
      setPlanFormErrors(formatZodFieldErrors(parse.error));
      return;
    }

    const payload = {
      name: planForm.name.trim(),
      description: planForm.description.trim(),
      priceBdt: Number(planForm.priceBdt || planForm.priceUsd * 110),
      priceUsd: Number(planForm.priceUsd),
      interval: planForm.interval,
      creditsGranted: Number(planForm.creditsGranted),
      features: planForm.featuresText.split('\n').filter((f) => f.trim().length > 0),
      modules: planForm.modules,
    };

    try {
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      if (editingPlan) {
        const res = await safeFetchJson(`/api/admin/plans/${editingPlan.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.ok) showNotification('Plan updated successfully.');
      } else {
        const res = await safeFetchJson('/api/admin/plans', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.ok) showNotification('New subscription plan created.');
      }
      setShowPlanModal(false);
      setEditingPlan(null);
      fetchAdminData();
    } catch (err) {
      console.warn('Plan save warning:', err);
    }
  };

  const handleDeletePlan = async (id: string) => {
    setIsDeletingPlan(true);
    try {
      const res = await safeFetchJson(`/api/admin/plans/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showNotification('Plan removed from database.');
        setPlanToDelete(null);
        fetchAdminData();
      }
    } catch (err) {
      console.warn('Plan delete warning:', err);
    } finally {
      setIsDeletingPlan(false);
    }
  };

  // User Status & Credit Adjustment Handlers
  const handleSetUserStatus = async (user: SaaSUser, newStatus: 'active' | 'suspended') => {
    if (user.status === newStatus) return;
    try {
      await safeFetchJson(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      showNotification(`Account for ${user.name} is now ${newStatus === 'active' ? 'Active' : 'Suspended'}.`);
      fetchAdminData();
    } catch (err) {
      console.warn('Status update warning:', err);
    }
  };

  const handleAddBonusCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForCredit) return;

    try {
      const newCredits = selectedUserForCredit.creditsRemaining + bonusCreditsInput;
      const newTotal = selectedUserForCredit.creditsTotal + bonusCreditsInput;

      await safeFetchJson(`/api/admin/users/${selectedUserForCredit.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          creditsRemaining: newCredits,
          creditsTotal: newTotal,
        }),
      });

      showNotification(`Added ${bonusCreditsInput} audio minutes to ${selectedUserForCredit.name}!`);
      setSelectedUserForCredit(null);
      fetchAdminData();
    } catch (err) {
      console.error(err);
    }
  };

  // Policy Handlers (Validated with Zod policyUpdateSchema)
  const handleSelectPolicy = (slug: PolicySlug) => {
    setSelectedPolicySlug(slug);
    setPolicyFormErrors({});
    const found = policiesList.find((p) => p.slug === slug);
    if (found) {
      setPolicyTitleInput(found.title);
      setPolicyContentInput(found.content);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolicyFormErrors({});

    const parse = policyUpdateSchema.safeParse({
      title: policyTitleInput,
      content: policyContentInput,
    });

    if (!parse.success) {
      setPolicyFormErrors(formatZodFieldErrors(parse.error));
      return;
    }

    setIsSavingPolicy(true);
    try {
      const res = await safeFetchJson<{ success: boolean; data: PlatformPolicy; message?: string }>(
        `/api/admin/policies/${selectedPolicySlug}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: parse.data.title,
            content: parse.data.content,
          }),
        }
      );

      if (res.ok && res.data?.success) {
        showNotification(res.data.message || 'Policy updated successfully.');
        fetchAdminData();
      } else {
        setPolicyFormErrors({ _global: res.data?.message || 'Failed to save policy.' });
      }
    } catch (err: any) {
      setPolicyFormErrors({ _global: err.message || 'Network error saving policy.' });
    } finally {
      setIsSavingPolicy(false);
    }
  };

  // User Inquiry Handlers
  const recomputeInquiryCounts = (rows: UserInquiry[]) => ({
    total: rows.length,
    unread: rows.filter((r) => r.status === 'unread').length,
    inReview: rows.filter((r) => r.status === 'in_review').length,
    resolved: rows.filter((r) => r.status === 'resolved').length,
  });

  const handleSelectInquiry = (inq: UserInquiry) => {
    setSelectedInquiryId(inq.id);
    setInquiryNotesDraft(inq.adminNotes || '');
    setConfirmDeleteInquiryId(null);
  };

  const handleUpdateInquiry = async (
    id: number,
    patch: { status?: InquiryStatus; adminNotes?: string },
    successText?: string
  ) => {
    if (!token) return;
    setIsUpdatingInquiry(true);
    try {
      const res = await safeFetchJson<{ success: boolean; data: UserInquiry; message?: string }>(
        `/api/admin/inquiries/${id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        }
      );

      if (res.ok && res.data?.success && res.data.data) {
        const updatedRow = res.data.data;
        const nextList = inquiriesList.map((item) => (item.id === id ? updatedRow : item));
        setInquiriesList(nextList);
        setInquiryCounts(recomputeInquiryCounts(nextList));
        if (patch.adminNotes !== undefined) {
          setInquiryNotesDraft(updatedRow.adminNotes || '');
        }
        showNotification(successText || 'Inquiry updated.');
      }
    } catch (err) {
      console.warn('Inquiry update warning:', err);
    } finally {
      setIsUpdatingInquiry(false);
    }
  };

  const handleDeleteInquiry = async (id: number) => {
    if (!token) return;
    setIsUpdatingInquiry(true);
    try {
      const res = await safeFetchJson<{ success: boolean; message?: string }>(
        `/api/admin/inquiries/${id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok && res.data?.success) {
        const nextList = inquiriesList.filter((item) => item.id !== id);
        setInquiriesList(nextList);
        setInquiryCounts(recomputeInquiryCounts(nextList));
        setConfirmDeleteInquiryId(null);
        const nextSelected = nextList[0] || null;
        setSelectedInquiryId(nextSelected ? nextSelected.id : null);
        setInquiryNotesDraft(nextSelected ? nextSelected.adminNotes || '' : '');
        showNotification('Inquiry removed from inbox.');
      }
    } catch (err) {
      console.warn('Inquiry delete warning:', err);
    } finally {
      setIsUpdatingInquiry(false);
    }
  };

  const filteredInquiries = inquiriesList.filter((inq) => {
    const q = inquirySearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inq.name.toLowerCase().includes(q) ||
      inq.email.toLowerCase().includes(q) ||
      (inq.subject || '').toLowerCase().includes(q) ||
      inq.message.toLowerCase().includes(q);
    const matchesStatus = inquiryStatusFilter === 'all' || inq.status === inquiryStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const selectedInquiry =
    filteredInquiries.find((i) => i.id === selectedInquiryId) ||
    inquiriesList.find((i) => i.id === selectedInquiryId) ||
    filteredInquiries[0] ||
    null;

  // Only creator users (non-superadmins) are counted and displayed
  const creatorUsers = usersList.filter((u) => u.role !== 'superadmin');

  const filteredUsers = creatorUsers.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchesStatus = userStatusFilter === 'all' || u.status === userStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredSubscriptions = useMemo(() => {
    const q = subscriptionSearch.trim().toLowerCase();
    if (!q) return subscriptionsList;
    return subscriptionsList.filter(
      (sub) =>
        (sub.userName || '').toLowerCase().includes(q) ||
        (sub.userEmail || '').toLowerCase().includes(q) ||
        (sub.planName || '').toLowerCase().includes(q) ||
        (sub.billingCycle || '').toLowerCase().includes(q) ||
        (sub.status || '').toLowerCase().includes(q) ||
        (sub.currency || '').toLowerCase().includes(q) ||
        String(sub.amount).includes(q)
    );
  }, [subscriptionsList, subscriptionSearch]);

  const filteredPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return paymentsList;
    return paymentsList.filter(
      (pay) =>
        (pay.transactionId || '').toLowerCase().includes(q) ||
        (pay.userEmail || '').toLowerCase().includes(q) ||
        (pay.planName || '').toLowerCase().includes(q) ||
        (pay.method || '').toLowerCase().includes(q) ||
        (pay.status || '').toLowerCase().includes(q) ||
        String(pay.amount).includes(q)
    );
  }, [paymentsList, paymentSearch]);

  const paginatedUsers = useMemo(() => paginateList(filteredUsers, usersPage), [filteredUsers, usersPage]);
  const paginatedSubscriptions = useMemo(
    () => paginateList(filteredSubscriptions, subscriptionsPage),
    [filteredSubscriptions, subscriptionsPage]
  );
  const paginatedPayments = useMemo(
    () => paginateList(filteredPayments, paymentsPage),
    [filteredPayments, paymentsPage]
  );
  const paginatedInquiries = useMemo(
    () => paginateList(filteredInquiries, inquiriesPage),
    [filteredInquiries, inquiriesPage]
  );

  // Derived Overview Metrics & Lists (100% from real DB records)
  const paidPayments = useMemo(
    () => paymentsList.filter((p) => p.status === 'paid'),
    [paymentsList]
  );

  const activeUsersCount = useMemo(
    () => creatorUsers.filter((u) => u.status === 'active').length,
    [creatorUsers]
  );
  const suspendedUsersCount = creatorUsers.length - activeUsersCount;
  const lowCreditUsersCount = useMemo(
    () => creatorUsers.filter((u) => u.creditsRemaining <= 5).length,
    [creatorUsers]
  );

  const totalMinutesAllocated = useMemo(
    () => creatorUsers.reduce((sum, u) => sum + (u.creditsTotal || 0), 0),
    [creatorUsers]
  );
  const totalMinutesRemaining = useMemo(
    () => creatorUsers.reduce((sum, u) => sum + (u.creditsRemaining || 0), 0),
    [creatorUsers]
  );
  const totalMinutesUsed = useMemo(
    () =>
      creatorUsers.reduce(
        (sum, u) =>
          sum + (u.creditsUsed ?? Math.max(0, (u.creditsTotal || 0) - (u.creditsRemaining || 0))),
        0
      ),
    [creatorUsers]
  );
  const creditUtilizationPct =
    totalMinutesAllocated > 0
      ? Math.min(100, Math.round((totalMinutesUsed / totalMinutesAllocated) * 100))
      : 0;

  const paidUserRows = useMemo(() => {
    const activeSubByUserId = new Map<number, SaaSSubscription>();
    subscriptionsList.forEach((s) => {
      const existing = activeSubByUserId.get(s.userId);
      if (!existing || s.status === 'active') {
        activeSubByUserId.set(s.userId, s);
      }
    });

    const paidTotalByUserId = new Map<number, number>();
    const paidTotalByEmail = new Map<string, number>();
    paidPayments.forEach((p) => {
      paidTotalByUserId.set(p.userId, (paidTotalByUserId.get(p.userId) || 0) + (p.amount || 0));
      if (p.userEmail) {
        const key = p.userEmail.toLowerCase();
        paidTotalByEmail.set(key, (paidTotalByEmail.get(key) || 0) + (p.amount || 0));
      }
    });

    const rows: Array<{
      key: string;
      name: string;
      email: string;
      planName: string;
      billingCycle: string;
      amount: number;
      status: string;
      renewalDate?: string;
      lifetimePaid: number;
      creditsRemaining: number;
    }> = [];

    const seenEmails = new Set<string>();

    subscriptionsList.forEach((sub) => {
      const matchedUser = creatorUsers.find((u) => u.id === sub.userId || u.email === sub.userEmail);
      const email = sub.userEmail || matchedUser?.email || '';
      if (email) seenEmails.add(email.toLowerCase());
      rows.push({
        key: `sub-${sub.id}`,
        name: sub.userName || matchedUser?.name || 'Subscriber',
        email,
        planName: sub.planName,
        billingCycle: sub.billingCycle,
        amount: sub.amount,
        status: sub.status,
        renewalDate: sub.currentPeriodEnd,
        lifetimePaid:
          paidTotalByUserId.get(sub.userId) ||
          (email ? paidTotalByEmail.get(email.toLowerCase()) || 0 : 0) ||
          sub.amount,
        creditsRemaining: matchedUser?.creditsRemaining ?? 0,
      });
    });

    creatorUsers.forEach((u) => {
      const emailLower = (u.email || '').toLowerCase();
      const isFreePlan =
        !u.planId ||
        u.planId.toLowerCase().includes('free') ||
        (u.planName || '').toLowerCase() === 'free';
      if (!isFreePlan && !seenEmails.has(emailLower)) {
        const matchedPlan = plans.find((p) => p.id === u.planId || p.name === u.planName);
        rows.push({
          key: `user-${u.id}`,
          name: u.name,
          email: u.email,
          planName: u.planName,
          billingCycle: matchedPlan?.interval || 'monthly',
          amount: matchedPlan?.priceUsd || 0,
          status: u.status,
          lifetimePaid:
            paidTotalByUserId.get(u.id) || paidTotalByEmail.get(emailLower) || 0,
          creditsRemaining: u.creditsRemaining,
        });
      }
    });

    return rows;
  }, [subscriptionsList, creatorUsers, paidPayments, plans]);

  const paidSubscribersCount = Math.max(
    analytics.activeSubscribersCount,
    paidUserRows.filter((r) => r.status === 'active').length
  );
  const freeUsersCount = Math.max(0, creatorUsers.length - paidUserRows.length);
  const paidConversionRate =
    creatorUsers.length > 0
      ? Math.min(100, Math.round((paidSubscribersCount / creatorUsers.length) * 100))
      : 0;
  const arpu = paidSubscribersCount > 0 ? analytics.mrr / paidSubscribersCount : 0;
  const paymentSuccessRate =
    paymentsList.length > 0 ? Math.round((paidPayments.length / paymentsList.length) * 100) : 100;

  const overviewFilteredUsers = useMemo(() => {
    const sorted = [...creatorUsers].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (overviewUserFilter === 'active') return sorted.filter((u) => u.status === 'active');
    if (overviewUserFilter === 'low_credits') return sorted.filter((u) => u.creditsRemaining <= 5);
    return sorted;
  }, [creatorUsers, overviewUserFilter]);

  const timelineBuckets = useMemo(() => {
    const allDates = [
      ...paymentsList.map((p) => new Date(p.createdAt)),
      ...creatorUsers.map((u) => new Date(u.createdAt)),
    ].filter((d) => !Number.isNaN(d.getTime()));

    const distinctMonths = new Set(
      allDates.map((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    );
    const useMonthly = distinctMonths.size > 1;

    const bucketMap = new Map<
      string,
      { label: string; sortKey: number; revenue: number; payments: number; signups: number }
    >();

    const getBucketInfo = (d: Date) => {
      if (useMonthly) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        const sortKey = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
        return { key, label, sortKey };
      }
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const sortKey = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      return { key, label, sortKey };
    };

    paidPayments.forEach((p) => {
      const d = new Date(p.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const { key, label, sortKey } = getBucketInfo(d);
      const cur = bucketMap.get(key) || { label, sortKey, revenue: 0, payments: 0, signups: 0 };
      cur.revenue += p.amount || 0;
      cur.payments += 1;
      bucketMap.set(key, cur);
    });

    creatorUsers.forEach((u) => {
      const d = new Date(u.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const { key, label, sortKey } = getBucketInfo(d);
      const cur = bucketMap.get(key) || { label, sortKey, revenue: 0, payments: 0, signups: 0 };
      cur.signups += 1;
      bucketMap.set(key, cur);
    });

    return Array.from(bucketMap.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(-8);
  }, [paymentsList, paidPayments, creatorUsers]);

  const planBreakdown = useMemo(() => {
    const counts = new Map<string, { name: string; users: number; mrr: number }>();
    plans.forEach((pl) => {
      counts.set(pl.name, { name: pl.name, users: 0, mrr: 0 });
    });

    creatorUsers.forEach((u) => {
      const label = u.planName || 'Free Starter';
      const entry = counts.get(label) || { name: label, users: 0, mrr: 0 };
      entry.users += 1;
      const matchedPlan = plans.find((pl) => pl.id === u.planId || pl.name === u.planName);
      if (matchedPlan && matchedPlan.priceUsd > 0) {
        entry.mrr += matchedPlan.priceUsd;
      }
      counts.set(label, entry);
    });

    const total = Math.max(1, creatorUsers.length);
    return Array.from(counts.values())
      .map((item) => ({
        ...item,
        sharePct: Math.round((item.users / total) * 100),
      }))
      .sort((a, b) => b.users - a.users);
  }, [plans, creatorUsers]);

  const gatewayBreakdown = useMemo(() => {
    const map = new Map<string, { method: string; count: number; volume: number }>();
    paidPayments.forEach((p) => {
      const key = (p.method || 'card').toUpperCase();
      const cur = map.get(key) || { method: key, count: 0, volume: 0 };
      cur.count += 1;
      cur.volume += p.amount || 0;
      map.set(key, cur);
    });
    const totalVol = Math.max(
      1,
      Array.from(map.values()).reduce((sum, g) => sum + g.volume, 0)
    );
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        sharePct: Math.round((g.volume / totalVol) * 100),
      }))
      .sort((a, b) => b.volume - a.volume);
  }, [paidPayments]);

  const adminNavItems: Array<{
    id: AdminTabId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'plans',
      label: 'Plans Management',
      icon: <Package className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'users',
      label: 'Users & Audio Credits',
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'subscriptions',
      label: 'Subscriptions',
      icon: <CreditCard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'payments',
      label: 'Payments & Ledger',
      icon: <Receipt className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'inquiries',
      label: 'User Inquiries',
      icon: <Inbox className="w-4 h-4 shrink-0" />,
      badge: inquiryCounts.unread > 0 ? inquiryCounts.unread : undefined,
    },
    {
      id: 'policies',
      label: 'Legal & Policies',
      icon: <FileText className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleSelectAdminTab = (tab: AdminTabId) => {
    setActiveAdminTab(tab);
    onCloseMobileSidebar?.();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-64 bg-[#141414] border-r border-[#282828] select-none">
      {/* Desktop Collapse Header */}
      <div className="hidden lg:flex px-3 pt-3 pb-1 items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6f7682] px-1">
          Admin Center
        </span>
        <Tooltip content="Collapse sidebar" side="right">
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(true)}
            className="w-7 h-7 rounded-lg bg-[#1a1c22] hover:bg-[#242832] border border-[#2a2e39] text-[#9ca3af] hover:text-[#4cc37c] flex items-center justify-center transition-all cursor-pointer"
            aria-label="Collapse admin sidebar"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </Tooltip>
      </div>

      {/* Mobile Drawer Header */}
      <div className="lg:hidden px-4 py-3 border-b border-[#282828] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-[#1db954] text-[#08100b] flex items-center justify-center font-bold text-xs">
            S
          </div>
          <span className="text-sm font-semibold text-[#e4e7ec] font-display">SuperAdmin</span>
        </div>
        <button
          type="button"
          onClick={() => onCloseMobileSidebar?.()}
          className="p-1.5 text-[#9ca3af] hover:text-[#e4e7ec] rounded-lg hover:bg-[#282828] cursor-pointer"
          aria-label="Close admin sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Left Vertical Section Navigation */}
      <nav className="p-3 pt-2 space-y-1 flex-1 overflow-y-auto" aria-label="SuperAdmin Sections">
        {adminNavItems.map((item) => {
          const isActive = activeAdminTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectAdminTab(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#23262c] text-[#e4e7ec] border border-[#32363f]'
                  : 'text-[#9ca3af] hover:text-[#e4e7ec] hover:bg-[#1c1e22] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={isActive ? 'text-[#3fb970]' : ''}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#1db954]/20 text-[#3fb970] border border-[#1db954]/30 leading-none shrink-0">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Compact Platform Snapshot */}
      <div className="p-3 border-t border-[#24262c] shrink-0">
        <div className="rounded-xl bg-[#18191d] border border-[#262930] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <div className="text-[11px] text-[#9ca3af]">Active Paid · MRR</div>
            <div className="font-mono tabular-nums font-semibold text-[#e4e7ec] truncate mt-0.5">
              {analytics.activeSubscribersCount} · ${analytics.mrr.toLocaleString()}
            </div>
          </div>
          <Tooltip content="Refresh admin data" side="right">
            <button
              type="button"
              onClick={fetchAdminData}
              className="w-7 h-7 rounded-lg bg-[#202227] hover:bg-[#2a2d34] border border-[#30343d] text-[#9ca3af] hover:text-[#4cc37c] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              aria-label="Refresh admin data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );

  const collapsedRailContent = (
    <div className="flex flex-col items-center h-full w-14 bg-[#141414] border-r border-[#282828] py-3 select-none">
      <Tooltip content="Expand sidebar" side="right" tone="accent">
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(false)}
          className="w-9 h-9 rounded-xl bg-[#1a1c22] hover:bg-[#242832] border border-[#2a2e39] text-[#9ca3af] hover:text-[#4cc37c] flex items-center justify-center transition-all cursor-pointer mb-2"
          aria-label="Expand admin sidebar"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      </Tooltip>

      <div className="w-7 border-t border-[#24262c] my-1.5 shrink-0" />

      <nav className="flex-1 flex flex-col items-center gap-1.5 py-1.5" aria-label="Collapsed SuperAdmin Navigation">
        {adminNavItems.map((item) => {
          const isActive = activeAdminTab === item.id;
          return (
            <Tooltip
              key={item.id}
              content={item.label}
              sublabel={item.badge ? `${item.badge} unread` : undefined}
              side="right"
              tone={isActive ? 'accent' : 'default'}
            >
              <button
                type="button"
                onClick={() => handleSelectAdminTab(item.id)}
                aria-label={item.label}
                className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#23262c] text-[#4cc37c] border border-[#32363f]'
                    : 'text-[#9ca3af] hover:text-[#e4e7ec] hover:bg-[#1c1e22] border border-transparent'
                }`}
              >
                {item.icon}
                {item.badge !== undefined && (
                  <span className="w-2 h-2 rounded-full bg-[#1db954] absolute top-1.5 right-1.5" />
                )}
              </button>
            </Tooltip>
          );
        })}
      </nav>

      <Tooltip content="Refresh admin data" side="right">
        <button
          type="button"
          onClick={fetchAdminData}
          aria-label="Refresh admin data"
          className="w-9 h-9 rounded-xl bg-[#181a1f] hover:bg-[#22252d] border border-[#2a2e38] text-[#9ca3af] hover:text-[#4cc37c] flex items-center justify-center cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </Tooltip>
    </div>
  );

  return (
    <div className="flex flex-1 min-w-0">
      {/* Desktop Collapsible Sticky Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-[57px] h-[calc(100vh-57px)] z-30 transition-[width] duration-200 ease-out overflow-hidden ${
          isSidebarCollapsed ? 'w-14' : 'w-64'
        }`}
      >
        {isSidebarCollapsed ? collapsedRailContent : sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => onCloseMobileSidebar?.()}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main SuperAdmin Content Column */}
      <main className="flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Global Admin Action Notification */}
        {actionSuccess && (
          <div className="p-3 bg-[#132517] border border-[#1db954]/35 rounded-xl text-xs text-[#d0d5dd] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#3fb970] shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* ================= TAB 0: DEDICATED OVERVIEW PAGE ================= */}
        {activeAdminTab === 'overview' && (
          <div className="space-y-6">
            {/* Control Center Header & Primary KPI Bar */}
            <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#282828]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/30">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#e4e7ec] font-display">
                      SuperAdmin Overview
                    </h2>
                    <p className="text-xs text-[#9ca3af] mt-0.5">
                      Real-time revenue analytics, subscriber growth, credit utilization, and account activity.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={fetchAdminData}>
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh Data</span>
                  </Button>
                </div>
              </div>

              {/* 4 Revenue & SaaS KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <Card className="p-4 bg-[#141416] border-[#282828]">
                  <div className="text-xs text-[#9ca3af] mb-1 flex items-center justify-between">
                    <span>Total Revenue</span>
                    <DollarSign className="w-4 h-4 text-[#3fb970]" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#3fb970] tabular-nums">
                    ${analytics.totalRevenue.toLocaleString()}
                  </div>
                  <div className="text-xs text-[#6f7682] mt-1">
                    {paidPayments.length} paid invoices ({paymentSuccessRate}% success)
                  </div>
                </Card>

                <Card className="p-4 bg-[#141416] border-[#282828]">
                  <div className="text-xs text-[#9ca3af] mb-1 flex items-center justify-between">
                    <span>Monthly Recurring Revenue (MRR)</span>
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-blue-400 tabular-nums">
                    ${analytics.mrr.toLocaleString()}
                  </div>
                  <div className="text-xs text-[#6f7682] mt-1">
                    ARPU ${arpu.toFixed(0)}/mo per paid user
                  </div>
                </Card>

                <Card className="p-4 bg-[#141416] border-[#282828]">
                  <div className="text-xs text-[#9ca3af] mb-1 flex items-center justify-between">
                    <span>Active Paid Subscribers</span>
                    <CreditCard className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-purple-400 tabular-nums">
                    {paidSubscribersCount}
                  </div>
                  <div className="text-xs text-[#6f7682] mt-1">
                    {paidConversionRate}% paid conversion rate
                  </div>
                </Card>

                <Card className="p-4 bg-[#141416] border-[#282828]">
                  <div className="text-xs text-[#9ca3af] mb-1 flex items-center justify-between">
                    <span>Total Registered Users</span>
                    <Users className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#e4e7ec] tabular-nums">
                    {creatorUsers.length}
                  </div>
                  <div className="text-xs text-[#6f7682] mt-1">
                    {activeUsersCount} active · {suspendedUsersCount} suspended
                  </div>
                </Card>
              </div>

              {/* Operational Health Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-[#24262c] text-xs">
                <div className="rounded-xl bg-[#131417] border border-[#24262c] px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[#9ca3af] text-[11px]">Free vs Paid Accounts</div>
                    <div className="font-mono font-semibold text-[#e4e7ec] mt-0.5 tabular-nums">
                      {freeUsersCount} Free · {paidUserRows.length} Paid
                    </div>
                  </div>
                  <Crown className="w-4 h-4 text-amber-400/85 shrink-0" />
                </div>

                <div className="rounded-xl bg-[#131417] border border-[#24262c] px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[#9ca3af] text-[11px]">Audio Credit Utilization</div>
                    <div className="font-mono font-semibold text-[#3fb970] mt-0.5 tabular-nums">
                      {creditUtilizationPct}% ({totalMinutesRemaining.toLocaleString()}m left)
                    </div>
                  </div>
                  <Zap className="w-4 h-4 text-[#3fb970] shrink-0" />
                </div>

                <div className="rounded-xl bg-[#131417] border border-[#24262c] px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-[#9ca3af] text-[11px]">Low-Credit Alerts (&le;5m)</div>
                    <div className="font-mono font-semibold text-[#e4e7ec] mt-0.5 tabular-nums">
                      {lowCreditUsersCount} {lowCreditUsersCount === 1 ? 'account' : 'accounts'}
                    </div>
                  </div>
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${
                      lowCreditUsersCount > 0 ? 'text-amber-400' : 'text-[#6f7682]'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectAdminTab('inquiries')}
                  className="rounded-xl bg-[#131417] hover:bg-[#191b20] border border-[#24262c] hover:border-[#323640] px-3.5 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-[#9ca3af] text-[11px]">Support Inbox</div>
                    <div className="font-mono font-semibold text-[#e4e7ec] mt-0.5 tabular-nums">
                      {inquiryCounts.unread} unread · {inquiryCounts.total} total
                    </div>
                  </div>
                  <Inbox className="w-4 h-4 text-blue-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Analytics Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Chart 1: Revenue & Registrations Timeline */}
              <div className="lg:col-span-7 bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#3fb970]" />
                      <span>
                        {overviewChartMetric === 'revenue'
                          ? 'Revenue & Invoice Volume Trend'
                          : 'Creator Registration Trend'}
                      </span>
                    </h3>
                    <p className="text-xs text-[#9ca3af] mt-0.5">
                      {overviewChartMetric === 'revenue'
                        ? 'Paid subscription revenue grouped chronologically'
                        : 'New creator signups across recorded periods'}
                    </p>
                  </div>

                  <div className="inline-flex items-center p-1 rounded-lg bg-[#121212] border border-[#282828] text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setOverviewChartMetric('revenue');
                        setHoveredChartIdx(null);
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                        overviewChartMetric === 'revenue'
                          ? 'bg-[#23262c] text-[#4cc37c]'
                          : 'text-[#9ca3af] hover:text-[#e4e7ec]'
                      }`}
                    >
                      Revenue ($)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOverviewChartMetric('signups');
                        setHoveredChartIdx(null);
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                        overviewChartMetric === 'signups'
                          ? 'bg-[#23262c] text-blue-400'
                          : 'text-[#9ca3af] hover:text-[#e4e7ec]'
                      }`}
                    >
                      New Users
                    </button>
                  </div>
                </div>

                {timelineBuckets.length === 0 ? (
                  <div className="h-52 rounded-xl bg-[#131417] border border-[#24262c] flex items-center justify-center text-xs text-[#9ca3af]">
                    No payment or registration records available yet.
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#131417] border border-[#24262c] p-4 space-y-3">
                    {(() => {
                      const values = timelineBuckets.map((b) =>
                        overviewChartMetric === 'revenue' ? b.revenue : b.signups
                      );
                      const maxVal = Math.max(1, ...values);
                      const activeBucket =
                        hoveredChartIdx !== null && timelineBuckets[hoveredChartIdx]
                          ? timelineBuckets[hoveredChartIdx]
                          : timelineBuckets[timelineBuckets.length - 1];

                      return (
                        <>
                          {/* Interactive Readout Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-[#22252c]">
                            <div className="flex items-center gap-2">
                              <Activity className="w-3.5 h-3.5 text-[#3fb970]" />
                              <span className="font-semibold text-[#e4e7ec]">
                                {activeBucket.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 font-mono tabular-nums text-[11px]">
                              <span className="text-[#3fb970]">
                                Revenue: ${activeBucket.revenue.toLocaleString()}
                              </span>
                              <span className="text-[#9ca3af]">
                                Invoices: {activeBucket.payments}
                              </span>
                              <span className="text-blue-400">
                                Signups: {activeBucket.signups}
                              </span>
                            </div>
                          </div>

                          {/* Responsive Interactive Bar Chart */}
                          <div className="h-44 flex items-end justify-between gap-2 pt-4">
                            {timelineBuckets.map((bucket, idx) => {
                              const rawVal =
                                overviewChartMetric === 'revenue' ? bucket.revenue : bucket.signups;
                              const heightPct = Math.max(
                                rawVal > 0 ? 12 : 4,
                                Math.round((rawVal / maxVal) * 100)
                              );
                              const isHovered = hoveredChartIdx === idx;
                              return (
                                <div
                                  key={bucket.label}
                                  onMouseEnter={() => setHoveredChartIdx(idx)}
                                  onMouseLeave={() => setHoveredChartIdx(null)}
                                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0 cursor-pointer group"
                                >
                                  <span className="text-[10px] font-mono tabular-nums text-[#9ca3af] group-hover:text-[#e4e7ec] truncate">
                                    {overviewChartMetric === 'revenue'
                                      ? `$${bucket.revenue}`
                                      : bucket.signups}
                                  </span>
                                  <div className="w-full flex-1 flex items-end justify-center">
                                    <div
                                      style={{ height: `${heightPct}%` }}
                                      className={`w-full max-w-[44px] rounded-t-lg transition-all duration-150 ${
                                        overviewChartMetric === 'revenue'
                                          ? isHovered
                                            ? 'bg-[#3fb970]'
                                            : 'bg-[#1db954]/75 group-hover:bg-[#3fb970]'
                                          : isHovered
                                          ? 'bg-blue-400'
                                          : 'bg-blue-500/70 group-hover:bg-blue-400'
                                      }`}
                                    />
                                  </div>
                                  <span className="text-[11px] font-mono text-[#6f7682] group-hover:text-[#d0d5dd] truncate max-w-full">
                                    {bucket.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Chart 2: Plan Tier Distribution & Payment Gateways */}
              <div className="lg:col-span-5 bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl space-y-5">
                {/* Plan Mix */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                      <Package className="w-4 h-4 text-purple-400" />
                      <span>Plan Tier Distribution</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('plans')}
                      className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Plans</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {planBreakdown.map((tier) => (
                      <div key={tier.name} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#d0d5dd] truncate">{tier.name}</span>
                          <span className="font-mono tabular-nums text-[#9ca3af]">
                            {tier.users} {tier.users === 1 ? 'user' : 'users'} · {tier.sharePct}%
                            {tier.mrr > 0 ? ` · $${tier.mrr}/mo` : ''}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#121212] border border-[#24262c] overflow-hidden">
                          <div
                            style={{ width: `${Math.max(4, tier.sharePct)}%` }}
                            className={`h-full rounded-full ${
                              tier.mrr > 0 ? 'bg-purple-400' : 'bg-[#4a4e57]'
                            }`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Gateway Mix */}
                <div className="pt-4 border-t border-[#24262c] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      Payment Gateway Breakdown
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('payments')}
                      className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Ledger</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>

                  {gatewayBreakdown.length === 0 ? (
                    <p className="text-xs text-[#6f7682]">No paid gateway transactions yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {gatewayBreakdown.map((gw) => (
                        <div
                          key={gw.method}
                          className="p-2.5 rounded-xl bg-[#131417] border border-[#24262c] space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-amber-400">{gw.method}</span>
                            <span className="font-mono text-[11px] text-[#9ca3af]">{gw.sharePct}%</span>
                          </div>
                          <div className="text-sm font-mono font-bold text-[#e4e7ec] tabular-nums">
                            ${gw.volume.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-[#6f7682]">
                            {gw.count} {gw.count === 1 ? 'txn' : 'txns'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Dual Lists Row: Registered User List + Paid User List */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Registered Users List */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#24262c]">
                  <div>
                    <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-400" />
                      <span>Registered Users ({creatorUsers.length})</span>
                    </h3>
                    <p className="text-xs text-[#9ca3af] mt-0.5">
                      Latest creator accounts and remaining audio minutes
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-[#121212] border border-[#282828] text-[11px]">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'active', label: 'Active' },
                          { id: 'low_credits', label: 'Low Mins' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setOverviewUserFilter(opt.id)}
                          className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                            overviewUserFilter === opt.id
                              ? 'bg-[#23262c] text-[#e4e7ec] font-semibold'
                              : 'text-[#9ca3af] hover:text-[#e4e7ec]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('users')}
                      className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Manage</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="border border-[#262930] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#121212] text-[#9ca3af] border-b border-[#262930]">
                      <tr>
                        <th className="p-2.5">User</th>
                        <th className="p-2.5">Plan</th>
                        <th className="p-2.5">Minutes</th>
                        <th className="p-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#24262c]">
                      {overviewFilteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-5 text-center text-[#9ca3af]">
                            No creator accounts match this filter.
                          </td>
                        </tr>
                      ) : (
                        overviewFilteredUsers.slice(0, 6).map((u) => (
                          <tr key={u.id} className="hover:bg-[#1f1f1f] transition-colors">
                            <td className="p-2.5">
                              <div className="font-semibold text-[#e4e7ec] truncate max-w-[160px]">
                                {u.name}
                              </div>
                              <div className="text-[11px] text-[#9ca3af] font-mono truncate max-w-[180px]">
                                {u.email}
                              </div>
                            </td>
                            <td className="p-2.5 text-[#d0d5dd] whitespace-nowrap">
                              {u.planName}
                            </td>
                            <td className="p-2.5 font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  u.creditsRemaining <= 5 ? 'text-rose-400' : 'text-[#3fb970]'
                                }`}
                              >
                                {u.creditsRemaining}m
                              </span>
                              <span className="text-[#6f7682]"> / {u.creditsTotal}m</span>
                            </td>
                            <td className="p-2.5 text-right whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                  u.status === 'active'
                                    ? 'bg-[#1db954]/12 text-[#3fb970]'
                                    : 'bg-rose-500/12 text-rose-400'
                                }`}
                              >
                                {u.status === 'active' ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Paid Users & Subscribers List */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#24262c]">
                  <div>
                    <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                      <Crown className="w-4 h-4 text-[#3fb970]" />
                      <span>Paid Users &amp; Subscribers ({paidUserRows.length})</span>
                    </h3>
                    <p className="text-xs text-[#9ca3af] mt-0.5">
                      Paying accounts, recurring cadence, and lifetime spend
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectAdminTab('subscriptions')}
                    className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>All Subscriptions</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="border border-[#262930] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#121212] text-[#9ca3af] border-b border-[#262930]">
                      <tr>
                        <th className="p-2.5">Paid Subscriber</th>
                        <th className="p-2.5">Plan</th>
                        <th className="p-2.5">Recurring</th>
                        <th className="p-2.5 text-right">Lifetime Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#24262c]">
                      {paidUserRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-5 text-center text-[#9ca3af]">
                            No paid subscribers recorded yet.
                          </td>
                        </tr>
                      ) : (
                        paidUserRows.slice(0, 6).map((row) => (
                          <tr key={row.key} className="hover:bg-[#1f1f1f] transition-colors">
                            <td className="p-2.5">
                              <div className="font-semibold text-[#e4e7ec] truncate max-w-[160px]">
                                {row.name}
                              </div>
                              <div className="text-[11px] text-[#9ca3af] font-mono truncate max-w-[180px]">
                                {row.email}
                              </div>
                            </td>
                            <td className="p-2.5 whitespace-nowrap">
                              <span className="font-semibold text-purple-300">{row.planName}</span>
                              <div className="text-[11px] text-[#6f7682] uppercase font-mono">
                                {row.billingCycle} · {row.status}
                              </div>
                            </td>
                            <td className="p-2.5 font-mono tabular-nums text-[#e4e7ec] whitespace-nowrap">
                              ${row.amount}
                              {row.renewalDate && (
                                <div className="text-[11px] text-[#6f7682]">
                                  Renews {new Date(row.renewalDate).toLocaleDateString()}
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 text-right font-mono tabular-nums font-bold text-[#3fb970] whitespace-nowrap">
                              ${row.lifetimePaid.toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Bottom Row: Recent Payments & Latest Inquiries */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Recent Payments Snapshot */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-[#24262c]">
                  <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-blue-400" />
                    <span>Recent Transactions</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectAdminTab('payments')}
                    className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Full Ledger</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>

                {paymentsList.length === 0 ? (
                  <p className="text-xs text-[#9ca3af] py-4 text-center">No transactions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {paymentsList.slice(0, 6).map((pay) => (
                      <div
                        key={pay.id}
                        className="p-2.5 rounded-xl bg-[#131417] border border-[#24262c] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#e4e7ec] truncate">{pay.userEmail}</div>
                          <div className="text-[11px] text-[#9ca3af] font-mono truncate">
                            {pay.planName} · {pay.method.toUpperCase()} ·{' '}
                            {new Date(pay.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-[#e4e7ec] tabular-nums">
                            ${pay.amount}
                          </div>
                          <span
                            className={`text-[10px] font-mono uppercase font-semibold ${
                              pay.status === 'paid' ? 'text-[#3fb970]' : 'text-rose-400'
                            }`}
                          >
                            {pay.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Latest Support Inquiries Snapshot */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-[#24262c]">
                  <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-[#3fb970]" />
                    <span>Latest User Inquiries</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectAdminTab('inquiries')}
                    className="text-xs text-[#3fb970] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Open Inbox</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>

                {inquiriesList.length === 0 ? (
                  <p className="text-xs text-[#9ca3af] py-4 text-center">No inquiries received yet.</p>
                ) : (
                  <div className="space-y-2">
                    {inquiriesList.slice(0, 6).map((inq) => (
                      <button
                        key={inq.id}
                        type="button"
                        onClick={() => {
                          handleSelectInquiry(inq);
                          handleSelectAdminTab('inquiries');
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-[#131417] hover:bg-[#191b20] border border-[#24262c] hover:border-[#323640] flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#e4e7ec] truncate">
                            {inq.subject || 'General Inquiry'}
                          </div>
                          <div className="text-[11px] text-[#9ca3af] truncate">
                            {inq.name} · {inq.email}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono uppercase font-semibold shrink-0 ${
                            inq.status === 'unread'
                              ? 'bg-[#1db954]/15 text-[#3fb970]'
                              : inq.status === 'in_review'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-[#23262c] text-[#9ca3af]'
                          }`}
                        >
                          {inq.status.replace('_', ' ')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ================= TAB 1: PLANS MANAGEMENT ================= */}
      {activeAdminTab === 'plans' && (
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#e4e7ec] font-display">
              Subscription Tiers ({plans.length} Total)
            </h3>
            <Button
              onClick={() => {
                setEditingPlan(null);
                setPlanForm({
                  name: '',
                  description: '',
                  priceBdt: 999,
                  priceUsd: 10,
                  interval: 'monthly',
                  creditsGranted: 300,
                  featuresText: 'SRT & TXT Subtitle Export\nAI YouTube Titles & Chapters\n16:9 HD Thumbnail Studio',
                  modules: ['subtitles_editor', 'voice_recorder'],
                });
                setShowPlanModal(true);
              }}
              size="sm"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Plan</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {plans.map((plan) => (
              <Card
                key={plan.id}
                className="p-5 flex flex-col justify-between relative group hover:border-[#3c3c3c]"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono text-purple-400 font-semibold">
                      {plan.id}
                    </span>
                    <Badge variant={plan.isActive ? 'emerald' : 'destructive'} className="text-xs">
                      {plan.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <h4 className="text-lg font-bold text-[#e4e7ec] font-display mb-1">
                    {plan.name}
                  </h4>
                  <p className="text-sm text-[#9ca3af] mb-4">{plan.description}</p>

                  <div className="p-3 rounded-xl bg-[#121212] border border-[#282828] mb-4">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold font-mono tabular-nums text-[#e4e7ec]">
                        ${plan.priceUsd}
                      </span>
                      <span className="text-xs text-[#9ca3af]">/mo (৳{plan.priceBdt})</span>
                    </div>
                    <div className="text-xs text-[#3fb970] font-semibold mt-1">
                      {plan.creditsGranted} Audio Minutes Granted
                    </div>
                  </div>

                  {/* Module Access Tags */}
                  <div className="mb-4">
                    <div className="text-xs uppercase font-bold text-[#9ca3af] mb-1.5 tracking-wider">
                      Module Access:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {plan.modules && plan.modules.length > 0 ? (
                        plan.modules.map((m) => (
                          <Badge
                            key={m}
                            variant="purple"
                            className="text-xs capitalize"
                          >
                            {m.replace(/_/g, ' ')}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-[#6f7682] italic">No modules enabled</span>
                      )}
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-[#d0d5dd] mb-5">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#3fb970] shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#282828] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlan(plan);
                      setPlanForm({
                        name: plan.name,
                        description: plan.description,
                        priceBdt: plan.priceBdt,
                        priceUsd: plan.priceUsd,
                        interval: plan.interval,
                        creditsGranted: plan.creditsGranted,
                        featuresText: plan.features.join('\n'),
                        modules: plan.modules && plan.modules.length > 0 ? plan.modules : ['subtitles_editor', 'voice_recorder'],
                      });
                      setShowPlanModal(true);
                    }}
                    className="flex items-center gap-1 text-xs text-[#d0d5dd] hover:text-[#e4e7ec] cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Edit Plan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlanToDelete(plan)}
                    className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 2: USERS & AUDIO CREDITS ================= */}
      {activeAdminTab === 'users' && (
        <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#282828]">
            <h3 className="text-sm font-bold text-[#e4e7ec] font-display">
              Creator Accounts & Audio Credits ({creatorUsers.length} Users)
            </h3>
            <span className="text-xs text-[#9ca3af]">Manage audio minute allowances and account status</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#6f7682] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search creator by name or email..."
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUsersPage(1);
                }}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9ca3af] whitespace-nowrap">Status Filter:</span>
              <Select
                ariaLabel="Filter users by status"
                size="md"
                value={userStatusFilter}
                onChange={(val) => {
                  setUserStatusFilter(val as any);
                  setUsersPage(1);
                }}
                className="w-40"
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'active', label: 'Active Only' },
                  { value: 'suspended', label: 'Suspended Only' },
                ]}
              />
            </div>
          </div>

          <div className="border border-[#282828] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#121212] text-[#9ca3af] border-b border-[#282828]">
                <tr>
                  <th className="p-3">Creator Account</th>
                  <th className="p-3">Active Plan</th>
                  <th className="p-3">Audio Minutes Remaining</th>
                  <th className="p-3">Account Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#282828]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#9ca3af]">
                      No creator accounts found matching search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u) => {
                    return (
                      <tr key={u.id} className="hover:bg-[#1f1f1f] transition-colors">
                        <td className="p-3">
                          <div className="font-semibold text-[#e4e7ec]">{u.name}</div>
                          <div className="text-xs text-[#9ca3af] font-mono">{u.email}</div>
                        </td>
                        <td className="p-3 font-medium text-[#d0d5dd]">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#121212] text-[#d0d5dd] border border-[#282828]">
                            {u.planName}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs">
                            <span className={`font-semibold ${u.creditsRemaining <= 5 ? 'text-red-400' : 'text-[#3fb970]'}`}>
                              {u.creditsRemaining}
                            </span>
                            <span className="text-[#6f7682]">
                              / {u.creditsTotal} mins
                            </span>
                          </div>
                        </td>
                        <td className="p-3">
                          <Select
                            ariaLabel={`Account status for ${u.name}`}
                            size="compact"
                            value={u.status === 'active' ? 'active' : 'suspended'}
                            onChange={(val) =>
                              handleSetUserStatus(u, val as 'active' | 'suspended')
                            }
                            className="w-32"
                            triggerClassName={
                              u.status === 'active'
                                ? 'border-[#1db954]/35 bg-[#1db954]/10 text-[#3fb970]'
                                : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                            }
                            options={[
                              { value: 'active', label: 'Active' },
                              { value: 'suspended', label: 'Suspended' },
                            ]}
                          />
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedUserForCredit(u)}
                            className="px-3 py-1 bg-[#1db954]/15 hover:bg-[#1db954]/25 text-[#4cc37c] rounded-full text-xs font-medium transition-colors cursor-pointer"
                          >
                            + Add Credits
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            currentPage={usersPage}
            totalItems={filteredUsers.length}
            onPageChange={setUsersPage}
          />
        </div>
      )}

      {/* ================= TAB 3: SUBSCRIPTIONS ================= */}
      {activeAdminTab === 'subscriptions' && (
        <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#282828]">
            <div>
              <h3 className="text-sm font-bold text-[#e4e7ec] font-display">
                Active Subscriptions ({subscriptionsList.length} Total)
              </h3>
              <span className="text-xs text-[#9ca3af]">
                Search and inspect subscriber plans, renewal cycles, and billing status
              </span>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#6f7682] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search subscriber, email, plan, status..."
                value={subscriptionSearch}
                onChange={(e) => {
                  setSubscriptionSearch(e.target.value);
                  setSubscriptionsPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          <div className="border border-[#282828] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#121212] text-[#9ca3af] border-b border-[#282828]">
                <tr>
                  <th className="p-3">Subscriber</th>
                  <th className="p-3">Plan</th>
                  <th className="p-3">Cadence</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Next Renewal</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#282828]">
                {filteredSubscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#9ca3af]">
                      No subscriptions found matching your search.
                    </td>
                  </tr>
                ) : (
                  paginatedSubscriptions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#1f1f1f] transition-colors">
                      <td className="p-3">
                        <div className="font-semibold text-[#e4e7ec]">{sub.userName || 'Subscriber'}</div>
                        <div className="text-xs text-[#9ca3af] font-mono">{sub.userEmail}</div>
                      </td>
                      <td className="p-3 font-semibold text-purple-300">{sub.planName}</td>
                      <td className="p-3 uppercase font-mono text-[#9ca3af]">{sub.billingCycle}</td>
                      <td className="p-3 font-mono tabular-nums font-bold text-[#e4e7ec]">
                        ${sub.amount} {sub.currency}
                      </td>
                      <td className="p-3 font-mono tabular-nums text-[#9ca3af]">
                        {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#1db954]/10 text-[#3fb970] border border-[#1db954]/20">
                          {sub.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            currentPage={subscriptionsPage}
            totalItems={filteredSubscriptions.length}
            onPageChange={setSubscriptionsPage}
          />
        </div>
      )}

      {/* ================= TAB 4: PAYMENTS & INVOICES ================= */}
      {activeAdminTab === 'payments' && (
        <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#282828]">
            <div>
              <h3 className="text-sm font-bold text-[#e4e7ec] font-display">
                Transaction Ledger & Invoices ({paymentsList.length} Total)
              </h3>
              <span className="text-xs text-[#9ca3af]">
                Filter invoices by reference ID, customer email, plan, or gateway
              </span>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#6f7682] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search txn ID, customer email, gateway..."
                value={paymentSearch}
                onChange={(e) => {
                  setPaymentSearch(e.target.value);
                  setPaymentsPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          <div className="border border-[#282828] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#121212] text-[#9ca3af] border-b border-[#282828]">
                <tr>
                  <th className="p-3">Txn Reference</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Plan</th>
                  <th className="p-3">Gateway</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#282828]">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#9ca3af]">
                      No payment invoices found matching your search.
                    </td>
                  </tr>
                ) : (
                  paginatedPayments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#1f1f1f] transition-colors">
                      <td className="p-3 font-mono text-[#d0d5dd] font-semibold">{pay.transactionId}</td>
                      <td className="p-3 text-[#d0d5dd]">{pay.userEmail}</td>
                      <td className="p-3 font-medium text-[#d0d5dd]">{pay.planName}</td>
                      <td className="p-3 uppercase font-mono font-bold text-amber-400">{pay.method}</td>
                      <td className="p-3 font-mono tabular-nums font-bold text-[#e4e7ec]">${pay.amount}</td>
                      <td className="p-3 font-mono tabular-nums text-[#9ca3af]">
                        {new Date(pay.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                            pay.status === 'paid'
                              ? 'bg-[#1db954]/10 text-[#3fb970] border border-[#1db954]/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {pay.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            currentPage={paymentsPage}
            totalItems={filteredPayments.length}
            onPageChange={setPaymentsPage}
          />
        </div>
      )}

      {/* ================= TAB 5: USER INQUIRIES INBOX ================= */}
      {activeAdminTab === 'inquiries' && (
        <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 shadow-xl space-y-5">
          {/* Section Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#282828]">
            <div>
              <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[#3fb970]" />
                <span>User Inquiries &amp; Contact Inbox</span>
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Incoming questions, agency quota requests, and creator support messages submitted across the platform.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: 'All', count: inquiryCounts.total },
                  { id: 'unread', label: 'Unread', count: inquiryCounts.unread },
                  { id: 'in_review', label: 'In Review', count: inquiryCounts.inReview },
                  { id: 'resolved', label: 'Resolved', count: inquiryCounts.resolved },
                ] as const
              ).map((pill) => {
                const active = inquiryStatusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setInquiryStatusFilter(pill.id);
                      setInquiriesPage(1);
                    }}
                    className={`px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#282828] border-[#3c3c3c] text-[#e4e7ec] font-semibold'
                        : 'bg-[#121212] border-[#282828] text-[#9ca3af] hover:text-[#d0d5dd]'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`font-mono text-[11px] px-1.5 rounded-full ${
                        pill.id === 'unread' && pill.count > 0
                          ? 'bg-[#1db954]/15 text-[#3fb970]'
                          : 'text-[#6f7682]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search Input */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6f7682] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search inquiries by sender name, email, subject, or message..."
                value={inquirySearch}
                onChange={(e) => {
                  setInquirySearch(e.target.value);
                  setInquiriesPage(1);
                }}
                className="pl-9 bg-[#121212] border-[#282828]"
              />
            </div>

            <div className="text-xs text-[#9ca3af]">
              Showing <span className="font-mono text-[#e4e7ec]">{filteredInquiries.length}</span> of{' '}
              <span className="font-mono text-[#e4e7ec]">{inquiriesList.length}</span> inquiries
            </div>
          </div>

          {/* Master-Detail Inbox Layout */}
          {inquiriesList.length === 0 ? (
            <div className="py-16 px-4 rounded-xl bg-[#121212] border border-[#282828] text-center space-y-2">
              <Inbox className="w-9 h-9 text-[#6f7682] mx-auto" />
              <div className="text-sm font-semibold text-[#e4e7ec]">No User Inquiries Yet</div>
              <p className="text-xs text-[#9ca3af] max-w-md mx-auto leading-relaxed">
                When visitors submit the Contact form or signed-in creators send an inquiry, their messages will appear here for review.
              </p>
            </div>
          ) : filteredInquiries.length === 0 ? (
            <div className="py-14 px-4 rounded-xl bg-[#121212] border border-[#282828] text-center space-y-2">
              <Search className="w-8 h-8 text-[#6f7682] mx-auto" />
              <div className="text-sm font-semibold text-[#e4e7ec]">No Matching Inquiries</div>
              <p className="text-xs text-[#9ca3af]">
                Try clearing your search query or switching the status filter above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Paginated Inquiry List */}
              <div className="lg:col-span-5 space-y-3">
                <div className="border border-[#282828] rounded-xl bg-[#121212] divide-y divide-[#282828] max-h-[600px] overflow-y-auto">
                  {paginatedInquiries.map((inq) => {
                  const isSelected = selectedInquiry?.id === inq.id;
                  const statusBadge =
                    inq.status === 'unread'
                      ? { label: 'Unread', cls: 'bg-[#1db954]/15 text-[#3fb970] border-[#1db954]/30' }
                      : inq.status === 'in_review'
                      ? { label: 'In Review', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/25' }
                      : { label: 'Resolved', cls: 'bg-[#242424] text-[#9ca3af] border-[#34373f]' };

                  return (
                    <button
                      key={inq.id}
                      type="button"
                      onClick={() => handleSelectInquiry(inq)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'bg-[#1f1f1f] border-l-2 border-l-[#3fb970]'
                          : 'hover:bg-[#191919]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {inq.status === 'unread' && (
                            <span className="w-2 h-2 rounded-full bg-[#3fb970] shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-[#e4e7ec] truncate">
                            {inq.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#6f7682] font-mono shrink-0">
                          {new Date(inq.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#9ca3af] truncate">
                          {inq.email}
                        </span>
                        <span className="text-[10px] text-[#6f7682] shrink-0">
                          {inq.source === 'creator_studio' ? 'Creator Studio' : 'Landing Form'}
                        </span>
                      </div>

                      <div className="text-xs font-medium text-[#d0d5dd] truncate">
                        {inq.subject?.trim() ? inq.subject : '(No Subject)'}
                      </div>

                      <p className="text-xs text-[#9ca3af] line-clamp-2 leading-relaxed">
                        {inq.message}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                        {inq.adminNotes?.trim() && (
                          <span className="text-[10px] text-[#6f7682] flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            <span>Has Notes</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                </div>
                <PaginationControls
                  compact
                  currentPage={inquiriesPage}
                  totalItems={filteredInquiries.length}
                  onPageChange={setInquiriesPage}
                />
              </div>

              {/* Right Column: Selected Inquiry Detail & Triage */}
              {selectedInquiry && (
                <div className="lg:col-span-7 border border-[#282828] rounded-xl bg-[#121212] p-5 space-y-5">
                  {/* Sender Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#282828]">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#242424] border border-[#323232] text-[#e4e7ec] font-bold text-sm flex items-center justify-center shrink-0">
                        {selectedInquiry.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-[#e4e7ec]">
                            {selectedInquiry.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#1f1f1f] text-[#9ca3af] border border-[#2e2e2e]">
                            {selectedInquiry.source === 'creator_studio'
                              ? 'Signed-in Creator'
                              : 'Public Visitor'}
                          </span>
                        </div>
                        <a
                          href={`mailto:${selectedInquiry.email}`}
                          className="text-xs font-mono text-[#3fb970] hover:underline flex items-center gap-1 mt-0.5"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{selectedInquiry.email}</span>
                        </a>
                        <div className="text-[11px] text-[#6f7682] flex items-center gap-1.5 mt-1">
                          <Clock className="w-3 h-3" />
                          <span>Received {new Date(selectedInquiry.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Triage Status Switcher */}
                    <div className="flex items-center gap-1 p-1 bg-[#181818] border border-[#282828] rounded-full self-start">
                      {(
                        [
                          { id: 'unread', label: 'Unread' },
                          { id: 'in_review', label: 'In Review' },
                          { id: 'resolved', label: 'Resolved' },
                        ] as const
                      ).map((st) => {
                        const active = selectedInquiry.status === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            disabled={isUpdatingInquiry}
                            onClick={() =>
                              handleUpdateInquiry(
                                selectedInquiry.id,
                                { status: st.id },
                                `Inquiry marked as ${st.label}.`
                              )
                            }
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? st.id === 'unread'
                                  ? 'bg-[#1db954]/20 text-[#3fb970]'
                                  : st.id === 'in_review'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-[#2c2c2c] text-[#e4e7ec]'
                                : 'text-[#9ca3af] hover:text-[#d0d5dd]'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subject & Full Message */}
                  <div className="p-4 rounded-xl bg-[#181818] border border-[#282828] space-y-2.5">
                    <div className="text-xs uppercase tracking-wider font-semibold text-[#6f7682]">
                      Subject
                    </div>
                    <div className="text-sm font-bold text-[#e4e7ec]">
                      {selectedInquiry.subject?.trim() || '(No Subject Provided)'}
                    </div>
                    <div className="pt-2 border-t border-[#282828] text-sm text-[#d0d5dd] whitespace-pre-wrap leading-relaxed">
                      {selectedInquiry.message}
                    </div>
                  </div>

                  {/* Internal SuperAdmin Notes */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#d0d5dd]">
                        Internal Admin Notes
                      </label>
                      <span className="text-[11px] text-[#6f7682]">
                        Private to SuperAdmin
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={inquiryNotesDraft}
                      onChange={(e) => setInquiryNotesDraft(e.target.value)}
                      placeholder="Record follow-up actions, custom plan quotes, or resolution notes..."
                      className="w-full px-3.5 py-2.5 bg-[#181818] border border-[#282828] rounded-xl text-xs text-[#d0d5dd] placeholder-[#6f7682] focus:outline-none focus:border-[#1db954]/60"
                    />
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-[#6f7682]">
                        Last updated {new Date(selectedInquiry.updatedAt || selectedInquiry.createdAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        disabled={
                          isUpdatingInquiry ||
                          inquiryNotesDraft === (selectedInquiry.adminNotes || '')
                        }
                        onClick={() =>
                          handleUpdateInquiry(
                            selectedInquiry.id,
                            { adminNotes: inquiryNotesDraft },
                            'Admin notes saved.'
                          )
                        }
                        className="px-3.5 py-1.5 rounded-full bg-[#242424] hover:bg-[#303030] disabled:opacity-40 text-xs font-semibold text-[#e4e7ec] border border-[#34373f] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-[#3fb970]" />
                        <span>Save Notes</span>
                      </button>
                    </div>
                  </div>

                  {/* Action Footer: Reply via Email & Two-step Delete */}
                  <div className="pt-4 border-t border-[#282828] flex flex-wrap items-center justify-between gap-3">
                    <a
                      href={`mailto:${selectedInquiry.email}?subject=${encodeURIComponent(
                        `Re: ${selectedInquiry.subject?.trim() || 'Your Scriby Inquiry'}`
                      )}`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1db954] hover:bg-[#1aa34a] text-[#08100b] text-xs font-bold transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Reply via Email</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    {confirmDeleteInquiryId === selectedInquiry.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-rose-300">Delete permanently?</span>
                        <button
                          type="button"
                          disabled={isUpdatingInquiry}
                          onClick={() => handleDeleteInquiry(selectedInquiry.id)}
                          className="px-3 py-1.5 rounded-full bg-rose-950/70 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteInquiryId(null)}
                          className="px-3 py-1.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-[#d0d5dd] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteInquiryId(selectedInquiry.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1f1f1f] hover:bg-rose-950/50 text-[#9ca3af] hover:text-rose-300 border border-[#282828] hover:border-rose-500/30 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Inquiry</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 6: LEGAL & POLICIES MANAGEMENT ================= */}
      {activeAdminTab === 'policies' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#e4e7ec] font-display flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#3fb970]" />
                <span>Legal Agreements & Platform Policies</span>
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Manage Terms & Conditions, Privacy Policy, and Refund Policy displayed dynamically on the public landing page.
              </p>
            </div>
          </div>

          {/* Policy Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                { slug: 'terms' as PolicySlug, label: 'Terms & Conditions', sub: 'Usage rules, license & creator rights', icon: BookOpen },
                { slug: 'privacy' as PolicySlug, label: 'Privacy Policy', sub: 'Data security, storage & confidentiality', icon: ShieldCheck },
                { slug: 'refund' as PolicySlug, label: 'Refund Policy', sub: 'Payment terms & refund eligibility', icon: Scale },
              ] as const
            ).map((item) => {
              const policyData = policiesList.find((p) => p.slug === item.slug);
              const isSelected = selectedPolicySlug === item.slug;
              const IconComp = item.icon;

              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => handleSelectPolicy(item.slug)}
                  className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-purple-950/20 border-purple-500/45 ring-1 ring-purple-500/25'
                      : 'bg-[#181818] border-[#282828] hover:bg-[#1f1f1f] hover:border-[#383838]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-lg ${isSelected ? 'bg-purple-500/20 text-purple-400' : 'bg-[#242424] text-[#9ca3af]'}`}>
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div>
                        <div className={`text-sm font-bold ${isSelected ? 'text-[#e4e7ec]' : 'text-[#d0d5dd]'}`}>
                          {item.label}
                        </div>
                        <div className="text-xs text-[#9ca3af]">{item.sub}</div>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[#6f7682] flex items-center justify-between pt-2 border-t border-[#282828]">
                    <span>Slug: <span className="font-mono text-[#9ca3af]">{item.slug}</span></span>
                    <span>
                      {policyData?.updatedAt ? `Updated: ${new Date(policyData.updatedAt).toLocaleDateString()}` : 'Ready to save'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Policy Editor Card */}
          <Card className="p-6 bg-[#181818] border-[#282828] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#282828]">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono uppercase font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Editing: {selectedPolicySlug}
                </span>
                <span className="text-xs text-[#9ca3af]">
                  Validated before saving
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPolicyPreviewMode(!policyPreviewMode)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#383838] bg-[#242424] text-[#d0d5dd] hover:text-[#e4e7ec] hover:bg-[#2c2c2c] transition-colors cursor-pointer"
                >
                  {policyPreviewMode ? 'Switch to Markdown Editor' : 'Live Preview Formatted'}
                </button>
              </div>
            </div>

            {policyFormErrors._global && (
              <div className="p-3 bg-red-950/40 border border-red-800/80 rounded-xl text-xs text-red-300">
                {policyFormErrors._global}
              </div>
            )}

            <form onSubmit={handleSavePolicy} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#d0d5dd] block mb-1.5">
                  Policy Title:
                </label>
                <input
                  type="text"
                  value={policyTitleInput}
                  onChange={(e) => setPolicyTitleInput(e.target.value)}
                  placeholder="e.g. Terms and Conditions"
                  className="w-full px-3.5 py-2.5 bg-[#121212] border border-[#282828] rounded-xl text-xs text-[#d0d5dd] focus:outline-none focus:border-purple-500/60"
                />
                {policyFormErrors.title && (
                  <p className="text-[11px] text-red-400 mt-1">{policyFormErrors.title}</p>
                )}
              </div>

              {!policyPreviewMode ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#d0d5dd]">
                      Policy Content (Markdown & Plain Text):
                    </label>
                    <span className="text-xs text-[#6f7682] font-mono tabular-nums">
                      {policyContentInput.length} characters
                    </span>
                  </div>
                  <textarea
                    rows={16}
                    value={policyContentInput}
                    onChange={(e) => setPolicyContentInput(e.target.value)}
                    placeholder="Enter policy terms in markdown or plain text with headings (##), bullet points (- ), and bold text (**)..."
                    className="w-full px-4 py-3 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] font-mono leading-relaxed focus:outline-none focus:border-[#1db954]/60"
                  />
                  {policyFormErrors.content && (
                    <p className="text-xs text-rose-400 mt-1">{policyFormErrors.content}</p>
                  )}
                  <p className="text-xs text-[#6f7682] mt-1.5">
                    Supports headings (## Title), bold text (**bold**), bullet points (- item), and paragraphs. Changes appear on the public footer modal once saved.
                  </p>
                </div>
              ) : (
                <div className="border border-[#282828] rounded-xl bg-[#121212] p-5 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#3fb970] mb-2">
                    Live Formatted Preview
                  </div>
                  <h4 className="text-lg font-bold text-[#e4e7ec] border-b border-[#282828] pb-2">
                    {policyTitleInput || 'Untitled Policy'}
                  </h4>
                  <div className="text-sm text-[#9ca3af] leading-relaxed space-y-3 whitespace-pre-wrap font-sans max-h-96 overflow-y-auto pr-2">
                    {policyContentInput}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#282828]">
                <button
                  type="button"
                  onClick={() => {
                    const found = policiesList.find((p) => p.slug === selectedPolicySlug);
                    if (found) {
                      setPolicyTitleInput(found.title);
                      setPolicyContentInput(found.content);
                    }
                    setPolicyFormErrors({});
                  }}
                  className="px-4 py-2 bg-[#242424] hover:bg-[#303030] text-[#9ca3af] hover:text-[#e4e7ec] text-xs font-semibold rounded-full transition-colors cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={isSavingPolicy}
                  className="px-5 py-2 bg-[#1db954] hover:bg-[#1aa34a] disabled:opacity-50 text-[#08100b] text-xs font-bold rounded-full transition-all flex items-center gap-2 cursor-pointer"
                >
                  {isSavingPolicy ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Policy...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Save Policy</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Bonus Credit Adjustment Modal */}
      {selectedUserForCredit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#181818] border border-[#282828] rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl p-6">
            <h4 className="text-base font-bold text-[#e4e7ec] font-display mb-1 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#3fb970]" />
              <span>Grant Bonus Audio Credits</span>
            </h4>
            <p className="text-xs text-[#9ca3af] mb-4">
              Add audio minutes to {selectedUserForCredit.name}&apos;s account balance.
            </p>

            <form onSubmit={handleAddBonusCredits} className="space-y-4">
              <div>
                <label className="text-xs text-[#d0d5dd] block mb-1">Minutes to Add:</label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={bonusCreditsInput}
                  onChange={(e) => setBonusCreditsInput(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 bg-[#121212] border border-[#282828] rounded-lg text-sm font-mono text-[#d0d5dd] focus:outline-none focus:border-[#1db954]/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUserForCredit(null)}
                  className="px-3 py-1.5 bg-[#242424] hover:bg-[#2c2c2c] text-[#d0d5dd] text-xs rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1db954] hover:bg-[#1aa34a] text-[#08100b] text-xs font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  Confirm Grant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plan Create / Edit Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#181818] border border-[#282828] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#282828] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#e4e7ec] font-display">
                {editingPlan ? 'Edit Subscription Plan' : 'Create New Subscription Plan'}
              </h3>
              <button
                onClick={() => setShowPlanModal(false)}
                className="p-1.5 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="p-6 space-y-4">
              <div>
                <label className="text-xs text-[#9ca3af] block mb-1">Plan Name:</label>
                <input
                  type="text"
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  placeholder="e.g. Creator Plus"
                  className="w-full px-3.5 py-2 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] focus:outline-none focus:border-[#1db954]/60"
                />
                {planFormErrors.name && (
                  <p className="text-xs text-rose-400 mt-1">{planFormErrors.name}</p>
                )}
              </div>

              <div>
                <label className="text-xs text-[#9ca3af] block mb-1">Description:</label>
                <input
                  type="text"
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="e.g. Best for growing YouTube creators..."
                  className="w-full px-3.5 py-2 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] focus:outline-none focus:border-[#1db954]/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#9ca3af] block mb-1">Price (USD $):</label>
                  <input
                    type="number"
                    value={planForm.priceUsd}
                    onChange={(e) => setPlanForm({ ...planForm, priceUsd: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3.5 py-2 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] font-mono focus:outline-none focus:border-[#1db954]/60"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#9ca3af] block mb-1">Audio Credits (Minutes):</label>
                  <input
                    type="number"
                    value={planForm.creditsGranted}
                    onChange={(e) => setPlanForm({ ...planForm, creditsGranted: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3.5 py-2 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] font-mono focus:outline-none focus:border-[#1db954]/60"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[#9ca3af] block mb-1">Features List (One item per line):</label>
                <textarea
                  rows={3}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  placeholder="SRT Subtitles&#10;AI YouTube Titles&#10;16:9 HD Thumbnails"
                  className="w-full px-3.5 py-2 bg-[#121212] border border-[#282828] rounded-xl text-sm text-[#d0d5dd] focus:outline-none focus:border-[#1db954]/60 leading-relaxed font-sans"
                />
              </div>

              <div>
                <label className="text-xs text-[#9ca3af] block mb-1.5 font-semibold">
                  Module-Wise Access Permissions:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-[#121212] border border-[#282828] rounded-xl">
                  {AVAILABLE_MODULES.map((mod) => {
                    const isChecked = planForm.modules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-start gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#1db954]/10 border-[#1db954]/40 text-[#e4e7ec]'
                            : 'bg-[#181818] border-[#282828] text-[#9ca3af] hover:text-[#d0d5dd]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPlanForm({
                                ...planForm,
                                modules: [...planForm.modules, mod.id],
                              });
                            } else {
                              setPlanForm({
                                ...planForm,
                                modules: planForm.modules.filter((m) => m !== mod.id),
                              });
                            }
                          }}
                          className="mt-0.5 rounded border-[#383838] accent-[#1db954] cursor-pointer"
                        />
                        <div className="flex-1">
                          <div className="text-xs font-semibold text-[#e4e7ec]">{mod.label}</div>
                          <div className="text-xs text-[#9ca3af] leading-snug">{mod.desc}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#282828]">
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="px-4 py-2 bg-[#282828] hover:bg-[#383838] text-[#d0d5dd] text-xs font-semibold rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1db954] hover:bg-[#1aa34a] text-[#08100b] text-xs font-bold rounded-full transition-all cursor-pointer"
                >
                  {editingPlan ? 'Update Plan' : 'Save Subscription Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plan Delete Warning Confirmation Modal */}
      {planToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => !isDeletingPlan && setPlanToDelete(null)}
        >
          <div
            className="bg-[#181818] border border-rose-500/30 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#e4e7ec] font-display">
                  Delete Subscription Plan?
                </h3>
                <p className="text-xs text-[#9ca3af] leading-relaxed">
                  You are about to permanently remove{' '}
                  <span className="font-semibold text-[#e4e7ec]">{planToDelete.name}</span>{' '}
                  (<span className="font-mono text-purple-300">{planToDelete.id}</span>). This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#121212] border border-[#282828] flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-[#e4e7ec]">{planToDelete.name}</div>
                <div className="text-[#9ca3af] mt-0.5 font-mono">
                  {planToDelete.creditsGranted} audio mins · {planToDelete.interval}
                </div>
              </div>
              <div className="font-mono font-bold text-sm text-[#e4e7ec]">
                ${planToDelete.priceUsd}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#24262c]">
              <button
                type="button"
                disabled={isDeletingPlan}
                onClick={() => setPlanToDelete(null)}
                className="px-4 py-2 bg-[#242424] hover:bg-[#303030] disabled:opacity-50 text-[#d0d5dd] text-xs font-semibold rounded-full transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingPlan}
                onClick={() => handleDeletePlan(planToDelete.id)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {isDeletingPlan ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Plan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      </main>
    </div>
  );
};
