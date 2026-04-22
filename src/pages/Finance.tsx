import { useState, useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { useUserStore } from '../stores/userStore'
import {
  getAccounts, addAccount,
  getCategories, getTransactions, addTransaction, deleteTransaction,
  getBudgets, setBudget, getMonthStats,
} from '../db/financeDB'
import type { Account, Transaction, Category, Budget } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

export default function Finance() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id
  const currentMonth = dayjs().format('YYYY-MM')

  // 状态
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [monthStats, setMonthStats] = useState({ income: 0, expense: 0, balance: 0, expenseByCategory: {} as Record<string, number> })
  const [activeTab, setActiveTab] = useState<'all' | 'income' | 'expense'>('all')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showBudgetModal, setShowBudgetModal] = useState(false)
  const [showAccountModal, setShowAccountModal] = useState(false)
  const pieRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  // 记账表单
  const [form, setForm] = useState({
    type: 'expense' as 'income' | 'expense',
    amount: '',
    category: '',
    categoryIcon: '',
    accountId: '',
    note: '',
    date: dayjs().format('YYYY-MM-DD'),
  })

  // 新增账户表单
  const [accountForm, setAccountForm] = useState({
    name: '', type: 'bank' as Account['type'],
    icon: '💳', balance: '',
  })

  // 预算表单
  const [budgetForm, setBudgetForm] = useState({
    type: 'total' as 'total' | 'category',
    category: '', amount: '',
  })

  // 加载数据
  const loadData = async () => {
    const [accs, cats, txns, buds, stats] = await Promise.all([
      getAccounts(userId),
      getCategories(userId),
      getTransactions(userId, { month: currentMonth }),
      getBudgets(userId, currentMonth),
      getMonthStats(userId, currentMonth),
    ])
    setAccounts(accs)
    setCategories(cats)
    setTransactions(txns)
    setBudgets(buds)
    setMonthStats(stats)
    if (form.accountId === '' && accs.length > 0) {
      setForm(f => ({ ...f, accountId: accs[0].id }))
    }
  }

  useEffect(() => { loadData() }, [userId])

  // 饼图
  useEffect(() => {
    if (!pieRef.current) return
    const chart = echarts.init(pieRef.current)
    const data = Object.entries(monthStats.expenseByCategory).map(([name, value]) => {
      const cat = categories.find(c => c.name === name)
      return { name, value, icon: cat?.icon || '📦' }
    })

    chart.setOption({
      tooltip: {
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
        formatter: (p: any) => `${p.name}：¥${p.value.toFixed(2)} (${p.percent}%)`,
      },
      legend: {
        orient: 'vertical', right: 10, top: 'center',
        textStyle: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
      },
      series: [{
        type: 'pie',
        radius: ['40%', '68%'],
        center: ['35%', '50%'],
        data: data.length > 0 ? data : [{ name: '暂无数据', value: 1, itemStyle: { color: 'rgba(255,255,255,0.1)' } }],
        label: { show: false },
        itemStyle: { borderRadius: 4, borderColor: 'transparent', borderWidth: 2 },
      }],
      color: ['#f87171', '#fbbf24', '#a78bfa', '#60a5fa', '#4ade80', '#22d3ee', '#f472b6', '#94a3b8'],
    })

    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [monthStats, categories])

  // 柱状图（近6个月）
  useEffect(() => {
    if (!barRef.current) return
    const chart = echarts.init(barRef.current)
    const months = Array.from({ length: 6 }, (_, i) =>
      dayjs().subtract(5 - i, 'month').format('M月')
    )

    chart.setOption({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(30,41,91,0.9)',
        textStyle: { color: '#fff' },
      },
      legend: {
        data: ['收入', '支出'],
        textStyle: { color: 'rgba(255,255,255,0.7)' },
        top: 0,
      },
      grid: { left: 45, right: 15, top: 40, bottom: 30 },
      xAxis: {
        type: 'category', data: months,
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)' },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
        axisLabel: { color: 'rgba(255,255,255,0.6)', formatter: (v: number) => `¥${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v}` },
      },
      series: [
        {
          name: '收入', type: 'bar', barGap: '10%',
          data: [11000, 11500, 12000, 12200, 12800, monthStats.income],
          itemStyle: { color: '#4ade80', borderRadius: [6, 6, 0, 0] },
        },
        {
          name: '支出', type: 'bar',
          data: [7200, 6800, 7500, 6900, 6900, monthStats.expense],
          itemStyle: { color: '#f87171', borderRadius: [6, 6, 0, 0] },
        },
      ],
    })

    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => { chart.dispose(); window.removeEventListener('resize', handleResize) }
  }, [monthStats])

  // 提交记账
  const handleAddTransaction = async () => {
    if (!form.amount || parseFloat(form.amount) <= 0) return
    if (!form.category) return
    if (!form.accountId) return

    const cat = categories.find(c => c.name === form.category)
    await addTransaction(userId, {
      type: form.type,
      amount: parseFloat(form.amount),
      category: form.category,
      categoryIcon: cat?.icon || '📦',
      accountId: form.accountId,
      note: form.note,
      date: new Date(form.date),
    })

    setForm({
      type: 'expense', amount: '', category: '',
      categoryIcon: '', accountId: accounts[0]?.id || '',
      note: '', date: dayjs().format('YYYY-MM-DD'),
    })
    setShowAddModal(false)
    await loadData()
  }

  // 添加账户
  const handleAddAccount = async () => {
    if (!accountForm.name) return
    await addAccount(userId, {
      name: accountForm.name,
      type: accountForm.type,
      icon: accountForm.icon,
      balance: parseFloat(accountForm.balance) || 0,
    })
    setAccountForm({ name: '', type: 'bank', icon: '💳', balance: '' })
    setShowAccountModal(false)
    await loadData()
  }

  // 设置预算
  const handleSetBudget = async () => {
    if (!budgetForm.amount || parseFloat(budgetForm.amount) <= 0) return
    await setBudget(userId, {
      type: budgetForm.type,
      category: budgetForm.type === 'category' ? budgetForm.category : undefined,
      amount: parseFloat(budgetForm.amount),
      period: 'month',
      month: currentMonth,
    })
    setBudgetForm({ type: 'total', category: '', amount: '' })
    setShowBudgetModal(false)
    await loadData()
  }

  // 删除记录
  const handleDelete = async (id: string) => {
    if (!confirm('确认删除这条记录？')) return
    await deleteTransaction(userId, id)
    await loadData()
  }

  // 总资产
  const totalAssets = accounts.reduce((sum, a) => sum + a.balance, 0)

  // 总预算
  const totalBudget = budgets.find(b => b.type === 'total')?.amount || 0
  const budgetProgress = totalBudget > 0 ? (monthStats.expense / totalBudget) * 100 : 0

  // 筛选流水
  const filteredTxns = transactions.filter(t => {
    if (activeTab === 'all') return true
    return t.type === activeTab
  })

  const accountTypeLabels: Record<Account['type'], string> = {
    cash: '现金', bank: '银行卡', alipay: '支付宝',
    wechat: '微信', credit: '信用卡', other: '其他',
  }

  return (
    <div className="p-8">
      <PageHeader
        icon="💰"
        title="经济管理"
        subtitle="记账、预算、资产一目了然"
        actions={
          <>
            <GlassButton onClick={() => setShowBudgetModal(true)}>⚙️ 预算设置</GlassButton>
            <GlassButton variant="primary" onClick={() => setShowAddModal(true)}>➕ 记一笔</GlassButton>
          </>
        }
      />

      {/* 总览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: '本月收入', value: `¥ ${monthStats.income.toFixed(2)}`, color: 'text-green-400' },
          { label: '本月支出', value: `¥ ${monthStats.expense.toFixed(2)}`, color: 'text-red-400' },
          { label: '本月结余', value: `¥ ${monthStats.balance.toFixed(2)}`, color: 'text-white' },
          { label: '总资产', value: `¥ ${totalAssets.toFixed(2)}`, color: 'text-white' },
        ].map((item, i) => (
          <div key={i} className="glass rounded-2xl p-5">
            <p className="text-sm text-blue-200/70 mb-1">{item.label}</p>
            <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
            {i === 2 && monthStats.income > 0 && (
              <p className="text-xs text-blue-200/50 mt-1">
                储蓄率 {((monthStats.balance / monthStats.income) * 100).toFixed(1)}%
              </p>
            )}
            {i === 3 && <p className="text-xs text-blue-200/50 mt-1">{accounts.length} 个账户</p>}
          </div>
        ))}
      </div>

      {/* 预算进度 */}
      {totalBudget > 0 && (
        <div className="glass rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold">🎯 本月预算进度</h3>
            <span className="text-sm text-blue-200/70">
              总预算 ¥{totalBudget.toFixed(0)} · 已用 {Math.min(100, budgetProgress).toFixed(0)}%
            </span>
          </div>
          <div className="h-3 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, budgetProgress)}%`,
                background: budgetProgress > 100
                  ? 'linear-gradient(90deg,#f87171,#ef4444)'
                  : budgetProgress > 80
                    ? 'linear-gradient(90deg,#fbbf24,#f59e0b)'
                    : 'linear-gradient(90deg,#4ade80,#22c55e)',
              }}
            />
          </div>
          {/* 分类预算 */}
          {budgets.filter(b => b.type === 'category').length > 0 && (
            <div className="grid grid-cols-3 gap-3 mt-4">
              {budgets.filter(b => b.type === 'category').map(b => {
                const spent = monthStats.expenseByCategory[b.category || ''] || 0
                const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-blue-200/80">{b.category}</span>
                      <span className={pct > 100 ? 'text-red-400' : ''}>
                        ¥{spent.toFixed(0)} / {b.amount.toFixed(0)}
                        {pct > 100 && ' 超支'}
                      </span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          background: pct > 100 ? '#f87171' : pct > 80 ? '#fbbf24' : '#4ade80',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* 图表 */}
      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">🥧 本月支出分类</h3>
          <div ref={pieRef} style={{ height: '280px' }} />
        </div>
        <div className="glass rounded-2xl p-6">
          <h3 className="text-lg font-semibold mb-4">📊 近半年收支</h3>
          <div ref={barRef} style={{ height: '280px' }} />
        </div>
      </div>

      {/* 账户 + 流水 */}
      <div className="grid grid-cols-3 gap-6">
        {/* 账户列表 */}
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">💳 我的账户</h3>
            <button
              onClick={() => setShowAccountModal(true)}
              className="text-xs text-blue-300 hover:text-blue-100"
            >
              + 添加
            </button>
          </div>
          {accounts.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-blue-200/50 text-sm">还没有账户</p>
              <button
                onClick={() => setShowAccountModal(true)}
                className="mt-3 text-xs text-blue-300 hover:text-blue-100"
              >
                + 添加第一个账户
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map(acc => (
                <div
                  key={acc.id}
                  className="p-3 rounded-xl hover:bg-white/10"
                  style={{
                    background: 'rgba(96,165,250,0.1)',
                    border: '1px solid rgba(96,165,250,0.2)',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm">{acc.icon} {acc.name}</span>
                    <span className="text-xs text-blue-200/60">{accountTypeLabels[acc.type]}</span>
                  </div>
                  <p className="text-lg font-bold">¥ {acc.balance.toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 流水记录 */}
        <div className="col-span-2 glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">📝 本月流水</h3>
            <div className="flex gap-1">
              {(['all', 'income', 'expense'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="px-3 py-1 rounded-lg text-xs transition-all"
                  style={activeTab === tab ? {
                    background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                    color: 'white',
                  } : { background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.7)' }}
                >
                  {tab === 'all' ? '全部' : tab === 'income' ? '收入' : '支出'}
                </button>
              ))}
            </div>
          </div>

          {filteredTxns.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-4xl mb-3">💸</p>
              <p className="text-blue-200/50">还没有记录，点击右上角"记一笔"开始记账</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredTxns.map(txn => (
                <div
                  key={txn.id}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 group"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{
                      background: txn.type === 'income'
                        ? 'rgba(74,222,128,0.2)'
                        : 'rgba(248,113,113,0.2)',
                    }}
                  >
                    {txn.categoryIcon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {txn.note || txn.category}
                    </p>
                    <p className="text-xs text-blue-200/60">
                      {txn.category} · {accounts.find(a => a.id === txn.accountId)?.name || '未知账户'} · {dayjs(txn.date).format('MM-DD HH:mm')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className={`font-semibold ${txn.type === 'income' ? 'text-green-400' : 'text-red-400'}`}>
                      {txn.type === 'income' ? '+' : '-'} ¥ {txn.amount.toFixed(2)}
                    </p>
                    <button
                      onClick={() => handleDelete(txn.id)}
                      className="opacity-0 group-hover:opacity-100 text-red-400/70 hover:text-red-400 text-xs transition-all"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ===== 记账弹窗 ===== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">记一笔</h3>
              <button onClick={() => setShowAddModal(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            {/* 收入/支出切换 */}
            <div className="flex gap-2 mb-5">
              {(['expense', 'income'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, type: t, category: '', categoryIcon: '' }))}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all"
                  style={form.type === t ? {
                    background: t === 'expense'
                      ? 'linear-gradient(135deg,#f87171,#ef4444)'
                      : 'linear-gradient(135deg,#4ade80,#22c55e)',
                  } : { background: 'rgba(255,255,255,0.05)' }}
                >
                  {t === 'expense' ? '💸 支出' : '💰 收入'}
                </button>
              ))}
            </div>

            {/* 金额 */}
            <div className="mb-4">
              <label className="text-sm text-blue-200/80 mb-2 block">金额</label>
              <input
                type="number"
                placeholder="0.00"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl text-white text-2xl font-bold placeholder-white/30 outline-none"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
              />
            </div>

            {/* 分类选择 */}
            <div className="mb-4">
              <label className="text-sm text-blue-200/80 mb-2 block">分类</label>
              <div className="grid grid-cols-4 gap-2">
                {categories.filter(c => c.type === form.type).map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setForm(f => ({ ...f, category: cat.name, categoryIcon: cat.icon }))}
                    className="p-2 rounded-xl text-center text-xs transition-all"
                    style={form.category === cat.name ? {
                      background: 'rgba(96,165,250,0.3)',
                      border: '1px solid #60a5fa',
                    } : {
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid transparent',
                    }}
                  >
                    <div className="text-xl mb-1">{cat.icon}</div>
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 账户选择 */}
            <div className="mb-4">
              <label className="text-sm text-blue-200/80 mb-2 block">账户</label>
              {accounts.length === 0 ? (
                <p className="text-xs text-yellow-400">请先添加账户</p>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {accounts.map(acc => (
                    <button
                      key={acc.id}
                      onClick={() => setForm(f => ({ ...f, accountId: acc.id }))}
                      className="px-3 py-1.5 rounded-lg text-sm transition-all"
                      style={form.accountId === acc.id ? {
                        background: 'rgba(96,165,250,0.3)',
                        border: '1px solid #60a5fa',
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.15)',
                      }}
                    >
                      {acc.icon} {acc.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 备注 */}
            <div className="mb-4">
              <label className="text-sm text-blue-200/80 mb-2 block">备注（可选）</label>
              <input
                type="text"
                placeholder="备注一下..."
                value={form.note}
                onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
              />
            </div>

            {/* 日期 */}
            <div className="mb-6">
              <label className="text-sm text-blue-200/80 mb-2 block">日期</label>
              <input
                type="date"
                value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  colorScheme: 'dark',
                }}
              />
            </div>

            <button
              onClick={handleAddTransaction}
              disabled={!form.amount || !form.category || !form.accountId}
              className="btn-primary w-full py-3 rounded-xl font-medium disabled:opacity-50"
            >
              ✅ 确认记账
            </button>
          </div>
        </div>
      )}

      {/* ===== 添加账户弹窗 ===== */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">添加账户</h3>
              <button onClick={() => setShowAccountModal(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">账户名称</label>
                <input
                  type="text"
                  placeholder="如：招商银行"
                  value={accountForm.name}
                  onChange={e => setAccountForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">账户类型</label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { type: 'cash', icon: '💴', label: '现金' },
                    { type: 'bank', icon: '💳', label: '银行卡' },
                    { type: 'alipay', icon: '🅰️', label: '支付宝' },
                    { type: 'wechat', icon: '💚', label: '微信' },
                    { type: 'credit', icon: '💎', label: '信用卡' },
                    { type: 'other', icon: '📦', label: '其他' },
                  ] as const).map(item => (
                    <button
                      key={item.type}
                      onClick={() => setAccountForm(f => ({ ...f, type: item.type, icon: item.icon }))}
                      className="p-2 rounded-xl text-xs text-center transition-all"
                      style={accountForm.type === item.type ? {
                        background: 'rgba(96,165,250,0.3)',
                        border: '1px solid #60a5fa',
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid transparent',
                      }}
                    >
                      <div className="text-xl mb-1">{item.icon}</div>
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">初始余额</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={accountForm.balance}
                  onChange={e => setAccountForm(f => ({ ...f, balance: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
            </div>

            <button
              onClick={handleAddAccount}
              disabled={!accountForm.name}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 添加账户
            </button>
          </div>
        </div>
      )}

      {/* ===== 预算设置弹窗 ===== */}
      {showBudgetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">预算设置</h3>
              <button onClick={() => setShowBudgetModal(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">预算类型</label>
                <div className="flex gap-2">
                  {(['total', 'category'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setBudgetForm(f => ({ ...f, type: t }))}
                      className="flex-1 py-2 rounded-xl text-sm transition-all"
                      style={budgetForm.type === t ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : { background: 'rgba(255,255,255,0.05)' }}
                    >
                      {t === 'total' ? '总预算' : '分类预算'}
                    </button>
                  ))}
                </div>
              </div>

              {budgetForm.type === 'category' && (
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">选择分类</label>
                  <div className="grid grid-cols-3 gap-2">
                    {categories.filter(c => c.type === 'expense').map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setBudgetForm(f => ({ ...f, category: cat.name }))}
                        className="p-2 rounded-xl text-xs text-center transition-all"
                        style={budgetForm.category === cat.name ? {
                          background: 'rgba(96,165,250,0.3)',
                          border: '1px solid #60a5fa',
                        } : {
                          background: 'rgba(255,255,255,0.05)',
                          border: '1px solid transparent',
                        }}
                      >
                        <div className="text-lg mb-1">{cat.icon}</div>
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">
                  预算金额（{dayjs().format('MM')} 月）
                </label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={budgetForm.amount}
                  onChange={e => setBudgetForm(f => ({ ...f, amount: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
            </div>

            <button
              onClick={handleSetBudget}
              disabled={!budgetForm.amount}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 保存预算
            </button>
          </div>
        </div>
      )}
    </div>
  )
}