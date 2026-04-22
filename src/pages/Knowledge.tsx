import { useState, useEffect } from 'react'
import { useUserStore } from '../stores/userStore'
import {
  getBooks, addBook, updateBook, deleteBook,
  getBookNotes, addBookNote, deleteBookNote,
  getMediaRecords, addMediaRecord, deleteMediaRecord,
  getNoteFolders, addNoteFolder, getNotes, addNote, updateNote, deleteNote,
} from '../db/knowledgeDB'
import type { Book, MediaRecord, Note, NoteFolder } from '../types'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import GlassButton from '../components/GlassButton'

type MainTab = 'books' | 'media' | 'notes'
type BookStatus = Book['status']
type MediaType = MediaRecord['type']

const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  want: '想读', reading: '在读', done: '已读',
}

const MEDIA_TYPE_CONFIG: Record<MediaType, { label: string; icon: string }> = {
  movie: { label: '电影', icon: '🎬' },
  tv: { label: '剧集', icon: '📺' },
  documentary: { label: '纪录片', icon: '🎥' },
  podcast: { label: '播客', icon: '🎧' },
  course: { label: '课程', icon: '🎓' },
}

const BOOK_COLORS = [
  'linear-gradient(135deg,#8b5cf6,#6366f1)',
  'linear-gradient(135deg,#06b6d4,#0891b2)',
  'linear-gradient(135deg,#f59e0b,#d97706)',
  'linear-gradient(135deg,#ec4899,#db2777)',
  'linear-gradient(135deg,#10b981,#059669)',
  'linear-gradient(135deg,#f87171,#ef4444)',
]

export default function Knowledge() {
  const { currentUser } = useUserStore()
  const userId = currentUser!.id

  const [activeTab, setActiveTab] = useState<MainTab>('books')
  const [books, setBooks] = useState<Book[]>([])
  const [mediaRecords, setMediaRecords] = useState<MediaRecord[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [folders, setFolders] = useState<NoteFolder[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>('')
  const [searchKeyword, setSearchKeyword] = useState('')
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [bookNotes, setBookNotes] = useState<{ id: string; content: string; date: Date }[]>([])
  const [selectedNote, setSelectedNote] = useState<Note | null>(null)
  const [bookStatusFilter, setBookStatusFilter] = useState<BookStatus | 'all'>('all')
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaType | 'all'>('all')

  // 弹窗状态
  const [showAddBook, setShowAddBook] = useState(false)
  const [showAddMedia, setShowAddMedia] = useState(false)
  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const [showAddFolder, setShowAddFolder] = useState(false)
  const [newBookNote, setNewBookNote] = useState('')

  // 书籍表单
  const [bookForm, setBookForm] = useState({
    title: '', author: '', type: 'paper' as Book['type'],
    totalPages: 0, currentPage: 0, status: 'want' as BookStatus,
  })

  // 媒体表单
  const [mediaForm, setMediaForm] = useState({
    type: 'movie' as MediaType,
    title: '', progress: '', status: 'want' as MediaRecord['status'],
    rating: 0,
  })

  // 笔记表单
  const [noteForm, setNoteForm] = useState({
    folder: '', tags: '', title: '', content: '',
  })

  // 文件夹表单
  const [folderForm, setFolderForm] = useState({ name: '', icon: '📁' })

  const loadData = async () => {
    const [bks, media, flds] = await Promise.all([
      getBooks(userId),
      getMediaRecords(userId),
      getNoteFolders(userId),
    ])
    setBooks(bks)
    setMediaRecords(media)
    setFolders(flds)
    if (selectedBook) {
      const refreshedSelectedBook = bks.find(book => book.id === selectedBook.id) ?? null
      setSelectedBook(refreshedSelectedBook)
    }
    if (!selectedFolder && flds.length > 0) {
      setSelectedFolder(flds[0].name)
    }
  }

  const loadNotes = async () => {
    const ns = await getNotes(userId, {
      folder: selectedFolder || undefined,
      search: searchKeyword || undefined,
    })
    setNotes(ns)
  }

  useEffect(() => { loadData() }, [userId])
  useEffect(() => { if (activeTab === 'notes') loadNotes() }, [activeTab, selectedFolder, searchKeyword, userId])

  // 加载书籍笔记
  const loadBookNotes = async (bookId: string) => {
    const ns = await getBookNotes(userId, bookId)
    setBookNotes(ns)
  }

  // 添加书籍
  const handleAddBook = async () => {
    if (!bookForm.title.trim()) return
    await addBook(userId, {
      title: bookForm.title.trim(),
      author: bookForm.author.trim(),
      type: bookForm.type,
      totalPages: bookForm.totalPages,
      currentPage: bookForm.currentPage,
      status: bookForm.status,
    })
    setBookForm({ title: '', author: '', type: 'paper', totalPages: 0, currentPage: 0, status: 'want' })
    setShowAddBook(false)
    await loadData()
  }

  // 更新阅读进度
  const handleUpdateProgress = async (book: Book, currentPage: number) => {
    const status: BookStatus = currentPage >= book.totalPages && book.totalPages > 0
      ? 'done' : currentPage > 0 ? 'reading' : book.status
    await updateBook(userId, book.id, { currentPage, status })
    await loadData()
  }

  // 添加书籍笔记
  const handleAddBookNote = async () => {
    if (!selectedBook || !newBookNote.trim()) return
    await addBookNote(userId, selectedBook.id, newBookNote.trim())
    setNewBookNote('')
    await loadBookNotes(selectedBook.id)
  }

  // 添加媒体
  const handleAddMedia = async () => {
    if (!mediaForm.title.trim()) return
    await addMediaRecord(userId, {
      type: mediaForm.type,
      title: mediaForm.title.trim(),
      progress: mediaForm.progress,
      status: mediaForm.status,
      rating: mediaForm.rating || undefined,
    })
    setMediaForm({ type: 'movie', title: '', progress: '', status: 'want', rating: 0 })
    setShowAddMedia(false)
    await loadData()
  }

  // 保存笔记
  const handleSaveNote = async () => {
    if (!noteForm.title.trim() || !noteForm.folder) return
    const tags = noteForm.tags.split(/[,，\s]+/).filter(t => t.trim())

    if (selectedNote) {
      await updateNote(userId, selectedNote.id, {
        title: noteForm.title,
        content: noteForm.content,
        tags,
        folder: noteForm.folder,
      })
    } else {
      await addNote(userId, {
        folder: noteForm.folder,
        tags,
        title: noteForm.title,
        content: noteForm.content,
      })
    }
    setShowNoteEditor(false)
    setSelectedNote(null)
    setNoteForm({ folder: selectedFolder, tags: '', title: '', content: '' })
    await loadNotes()
  }

  // 编辑笔记
  const handleEditNote = (note: Note) => {
    setSelectedNote(note)
    setNoteForm({
      folder: note.folder,
      tags: note.tags.join(', '),
      title: note.title,
      content: note.content,
    })
    setShowNoteEditor(true)
  }

  // 添加文件夹
  const handleAddFolder = async () => {
    if (!folderForm.name.trim()) return
    await addNoteFolder(userId, folderForm.name.trim(), folderForm.icon)
    setFolderForm({ name: '', icon: '📁' })
    setShowAddFolder(false)
    await loadData()
  }

  // 过滤书籍
  const filteredBooks = bookStatusFilter === 'all'
    ? books : books.filter(b => b.status === bookStatusFilter)

  // 过滤媒体
  const filteredMedia = mediaTypeFilter === 'all'
    ? mediaRecords : mediaRecords.filter(m => m.type === mediaTypeFilter)

  const FOLDER_ICONS = ['📁', '💡', '💼', '📖', '🌱', '🎯', '🎨', '🔬', '💭', '⭐']

  return (
    <div className="p-8">
      <PageHeader
        icon="📚"
        title="思维认知"
        subtitle="持续学习，记录所思所想"
        actions={
          <div className="flex gap-3">
            {activeTab === 'notes' && (
              <GlassButton onClick={() => {
                setSelectedNote(null)
                setNoteForm({ folder: selectedFolder, tags: '', title: '', content: '' })
                setShowNoteEditor(true)
              }}>
                📝 新建小记
              </GlassButton>
            )}
            {activeTab === 'books' && (
              <GlassButton variant="primary" onClick={() => setShowAddBook(true)}>
                ➕ 添加书籍
              </GlassButton>
            )}
            {activeTab === 'media' && (
              <GlassButton variant="primary" onClick={() => setShowAddMedia(true)}>
                ➕ 添加记录
              </GlassButton>
            )}
          </div>
        }
      />

      {/* 概览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">当前得分</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">90</span>
            <span className="text-sm text-blue-200/60 mb-1">/100</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">年度阅读</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">
              {books.filter(b => b.status === 'done').length}
            </span>
            <span className="text-sm text-blue-200/60 mb-1">本</span>
          </div>
          <div className="h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-purple-400 rounded-full"
              style={{ width: `${Math.min(100, (books.filter(b => b.status === 'done').length / 30) * 100)}%` }}
            />
          </div>
          <p className="text-xs text-blue-200/50 mt-1">目标 30 本</p>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">媒体记录</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{mediaRecords.length}</span>
            <span className="text-sm text-blue-200/60 mb-1">条</span>
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-blue-200/70 mb-1">小记数量</p>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold">{notes.length}</span>
            <span className="text-sm text-blue-200/60 mb-1">条</span>
          </div>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="flex gap-2 mb-6">
        {([
          { key: 'books', label: '📖 阅读' },
          { key: 'media', label: '🎬 影视/播客/课程' },
          { key: 'notes', label: '💭 小记' },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="px-5 py-2 rounded-xl text-sm font-medium transition-all"
            style={activeTab === tab.key ? {
              background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
              color: 'white',
            } : {
              background: 'rgba(255,255,255,0.05)',
              color: 'rgba(255,255,255,0.7)',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ===== 阅读页 ===== */}
      {activeTab === 'books' && (
        <div>
          {/* 状态筛选 */}
          <div className="flex gap-2 mb-4">
            {(['all', 'want', 'reading', 'done'] as const).map(status => (
              <button
                key={status}
                onClick={() => setBookStatusFilter(status)}
                className="px-4 py-1.5 rounded-lg text-xs transition-all"
                style={bookStatusFilter === status ? {
                  background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                } : { background: 'rgba(255,255,255,0.05)' }}
              >
                {status === 'all' ? '全部' : BOOK_STATUS_LABELS[status]}
                <span className="ml-1 text-blue-200/60">
                  ({status === 'all' ? books.length : books.filter(b => b.status === status).length})
                </span>
              </button>
            ))}
          </div>

          {filteredBooks.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center">
              <p className="text-4xl mb-3">📚</p>
              <p className="text-blue-200/50">还没有书籍记录，点击右上角添加</p>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-4">
              {filteredBooks.map((book, index) => (
                <div
                  key={book.id}
                  onClick={() => {
                    setSelectedBook(book)
                    loadBookNotes(book.id)
                  }}
                  className="cursor-pointer transition-all hover:-translate-y-1"
                >
                  {/* 书封面 */}
                  <div
                    className="aspect-[3/4] rounded-xl flex items-center justify-center text-center p-4 mb-2 relative"
                    style={{ background: BOOK_COLORS[index % BOOK_COLORS.length] }}
                  >
                    <div>
                      <p className="font-bold text-sm leading-tight">{book.title}</p>
                      {book.author && (
                        <p className="text-xs text-white/60 mt-1">{book.author}</p>
                      )}
                    </div>
                    {/* 状态角标 */}
                    <div
                      className="absolute top-2 right-2 text-xs px-1.5 py-0.5 rounded-full"
                      style={{
                        background: book.status === 'done' ? 'rgba(74,222,128,0.8)'
                          : book.status === 'reading' ? 'rgba(96,165,250,0.8)'
                          : 'rgba(255,255,255,0.2)',
                      }}
                    >
                      {BOOK_STATUS_LABELS[book.status]}
                    </div>
                  </div>

                  <p className="text-sm font-medium truncate">{book.title}</p>
                  <p className="text-xs text-blue-200/60">{book.author || '未知作者'}</p>

                  {/* 进度条 */}
                  {book.totalPages > 0 && (
                    <>
                      <div className="h-1 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (book.currentPage / book.totalPages) * 100)}%`,
                            background: book.status === 'done' ? '#4ade80' : '#60a5fa',
                          }}
                        />
                      </div>
                      <p className="text-xs text-blue-200/50 mt-0.5">
                        {book.type === 'ebook' ? '📱' : '📘'}{' '}
                        {book.currentPage}/{book.totalPages} 页
                      </p>
                    </>
                  )}
                </div>
              ))}

              {/* 添加按钮 */}
              <div
                onClick={() => setShowAddBook(true)}
                className="cursor-pointer transition-all hover:-translate-y-1"
              >
                <div
                  className="aspect-[3/4] rounded-xl flex items-center justify-center"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '2px dashed rgba(255,255,255,0.2)',
                  }}
                >
                  <span className="text-4xl text-blue-200/40">＋</span>
                </div>
                <p className="text-sm text-blue-200/50 mt-2 text-center">添加书籍</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== 媒体记录页 ===== */}
      {activeTab === 'media' && (
        <div>
          {/* 类型筛选 */}
          <div className="flex gap-2 mb-4 flex-wrap">
            <button
              onClick={() => setMediaTypeFilter('all')}
              className="px-4 py-1.5 rounded-lg text-xs transition-all"
              style={mediaTypeFilter === 'all' ? {
                background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
              } : { background: 'rgba(255,255,255,0.05)' }}
            >
              全部 ({mediaRecords.length})
            </button>
            {(Object.keys(MEDIA_TYPE_CONFIG) as MediaType[]).map(type => (
              <button
                key={type}
                onClick={() => setMediaTypeFilter(type)}
                className="px-4 py-1.5 rounded-lg text-xs transition-all"
                style={mediaTypeFilter === type ? {
                  background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                } : { background: 'rgba(255,255,255,0.05)' }}
              >
                {MEDIA_TYPE_CONFIG[type].icon} {MEDIA_TYPE_CONFIG[type].label}
                ({mediaRecords.filter(m => m.type === type).length})
              </button>
            ))}
          </div>

          {filteredMedia.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center">
              <p className="text-4xl mb-3">🎬</p>
              <p className="text-blue-200/50">还没有记录，点击右上角添加</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {filteredMedia.map(record => (
                <div
                  key={record.id}
                  className="glass rounded-2xl p-5 hover:bg-white/10 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{MEDIA_TYPE_CONFIG[record.type].icon}</span>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{ background: 'rgba(255,255,255,0.1)' }}
                      >
                        {MEDIA_TYPE_CONFIG[record.type].label}
                      </span>
                    </div>
                    <button
                      onClick={() => deleteMediaRecord(userId, record.id).then(loadData)}
                      className="opacity-0 group-hover:opacity-100 text-red-400/70 hover:text-red-400 transition-all"
                    >
                      🗑️
                    </button>
                  </div>

                  <p className="font-medium mb-1">{record.title}</p>

                  <div className="flex items-center gap-2 text-xs text-blue-200/60">
                    <span>{record.status === 'done' ? '✅ 已完成' : record.status === 'watching' ? '▶️ 进行中' : '📌 想看'}</span>
                    {record.progress && <span>· {record.progress}</span>}
                  </div>

                  {record.rating && (
                    <div className="flex gap-0.5 mt-2">
                      {[1, 2, 3, 4, 5].map(s => (
                        <span key={s} className={s <= record.rating! ? 'text-yellow-400' : 'text-white/20'}>
                          ★
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===== 小记页 ===== */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-4 gap-6">
          {/* 文件夹侧边栏 */}
          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">📁 文件夹</h3>
              <button
                onClick={() => setShowAddFolder(true)}
                className="text-xs text-blue-300 hover:text-blue-100"
              >
                +
              </button>
            </div>

            <div className="space-y-1 mb-4">
              <button
                onClick={() => setSelectedFolder('')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all hover:bg-white/5"
                style={selectedFolder === '' ? {
                  background: 'rgba(96,165,250,0.2)',
                  border: '1px solid rgba(96,165,250,0.4)',
                } : { border: '1px solid transparent' }}
              >
                <span>📚</span>
                <span className="flex-1 text-left">全部</span>
                <span className="text-xs text-blue-200/60">{notes.length}</span>
              </button>

              {folders.map(folder => {
                const count = notes.filter(n => n.folder === folder.name).length
                return (
                  <button
                    key={folder.id}
                    onClick={() => setSelectedFolder(folder.name)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all hover:bg-white/5"
                    style={selectedFolder === folder.name ? {
                      background: 'rgba(96,165,250,0.2)',
                      border: '1px solid rgba(96,165,250,0.4)',
                    } : { border: '1px solid transparent' }}
                  >
                    <span>{folder.icon}</span>
                    <span className="flex-1 text-left">{folder.name}</span>
                    <span className="text-xs text-blue-200/60">{count}</span>
                  </button>
                )
              })}
            </div>

            {/* 搜索 */}
            <input
              type="text"
              placeholder="🔍 搜索..."
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm placeholder-white/40 outline-none"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.15)',
              }}
            />
          </div>

          {/* 笔记列表 */}
          <div className="col-span-3 space-y-3">
            {notes.length === 0 ? (
              <div className="glass rounded-2xl p-12 text-center">
                <p className="text-4xl mb-3">💭</p>
                <p className="text-blue-200/50">还没有小记，点击右上角新建</p>
              </div>
            ) : (
              notes.map(note => (
                <div
                  key={note.id}
                  className="glass rounded-2xl p-5 hover:bg-white/10 transition-all cursor-pointer group"
                  onClick={() => handleEditNote(note)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{note.title}</p>
                      <p className="text-xs text-blue-200/60 mt-0.5">
                        {note.folder} · {dayjs(note.updatedAt).format('MM月DD日 HH:mm')}
                      </p>
                    </div>
                    <button
                      onClick={e => {
                        e.stopPropagation()
                        deleteNote(userId, note.id).then(loadNotes)
                      }}
                      className="opacity-0 group-hover:opacity-100 text-red-400/70 hover:text-red-400 transition-all"
                    >
                      🗑️
                    </button>
                  </div>

                  <p className="text-sm text-blue-100/70 leading-relaxed line-clamp-2">
                    {note.content}
                  </p>

                  {note.tags.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {note.tags.map(tag => (
                        <span
                          key={tag}
                          className="text-xs px-2 py-0.5 rounded-full"
                          style={{ background: 'rgba(96,165,250,0.2)', color: '#93c5fd' }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===== 书籍详情弹窗 ===== */}
      {selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h3 className="text-2xl font-bold">{selectedBook.title}</h3>
                <p className="text-blue-200/70 mt-1">{selectedBook.author}</p>
              </div>
              <button
                onClick={() => setSelectedBook(null)}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            {/* 进度更新 */}
            {selectedBook.totalPages > 0 && (
              <div className="glass rounded-xl p-4 mb-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-blue-200/80">阅读进度</span>
                  <span className="text-sm">
                    {selectedBook.currentPage} / {selectedBook.totalPages} 页
                  </span>
                </div>
                <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-3">
                  <div
                    className="h-full rounded-full bg-blue-400 transition-all"
                    style={{
                      width: `${Math.min(100, (selectedBook.currentPage / selectedBook.totalPages) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="当前页码"
                    className="flex-1 px-3 py-2 rounded-lg text-sm text-white placeholder-white/40 outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                    }}
                    onBlur={e => {
                      const page = parseInt(e.target.value)
                      if (page >= 0) handleUpdateProgress(selectedBook, page)
                    }}
                    defaultValue={selectedBook.currentPage}
                  />
                  <button
                    onClick={() => handleUpdateProgress(selectedBook, selectedBook.totalPages)}
                    className="btn-primary px-4 py-2 rounded-lg text-sm"
                  >
                    标记完读
                  </button>
                </div>
              </div>
            )}

            {/* 状态和类型 */}
            <div className="flex gap-3 mb-5">
              {(['want', 'reading', 'done'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => updateBook(userId, selectedBook.id, { status: s }).then(loadData)}
                  className="flex-1 py-2 rounded-xl text-sm transition-all"
                  style={selectedBook.status === s ? {
                    background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                  } : { background: 'rgba(255,255,255,0.05)' }}
                >
                  {BOOK_STATUS_LABELS[s]}
                </button>
              ))}
            </div>

            {/* 笔记区 */}
            <div>
              <h4 className="font-semibold mb-3">📝 阅读笔记</h4>
              <div className="space-y-3 mb-4 max-h-48 overflow-y-auto">
                {bookNotes.map(note => (
                  <div
                    key={note.id}
                    className="flex items-start gap-3 p-3 rounded-xl group"
                    style={{ background: 'rgba(255,255,255,0.05)' }}
                  >
                    <div className="flex-1">
                      <p className="text-sm leading-relaxed">{note.content}</p>
                      <p className="text-xs text-blue-200/50 mt-1">
                        {dayjs(note.date).format('MM月DD日 HH:mm')}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteBookNote(userId, note.id).then(() => loadBookNotes(selectedBook.id))}
                      className="opacity-0 group-hover:opacity-100 text-red-400/70 text-xs transition-all"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
                {bookNotes.length === 0 && (
                  <p className="text-blue-200/50 text-sm text-center py-4">还没有笔记</p>
                )}
              </div>

              <div className="flex gap-2">
                <textarea
                  rows={2}
                  placeholder="记录阅读感想、摘录、思考..."
                  value={newBookNote}
                  onChange={e => setNewBookNote(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-sm text-white placeholder-white/40 outline-none resize-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.15)',
                  }}
                />
                <button
                  onClick={handleAddBookNote}
                  disabled={!newBookNote.trim()}
                  className="btn-primary px-4 rounded-xl text-sm disabled:opacity-50"
                >
                  添加
                </button>
              </div>
            </div>

            {/* 删除按钮 */}
            <button
              onClick={() => {
                if (confirm('确认删除此书籍？')) {
                  deleteBook(userId, selectedBook.id).then(() => {
                    setSelectedBook(null)
                    loadData()
                  })
                }
              }}
              className="w-full mt-4 py-2.5 rounded-xl text-sm text-red-400/70 hover:text-red-400 hover:bg-red-400/10 transition-all"
            >
              🗑️ 删除书籍
            </button>
          </div>
        </div>
      )}

      {/* ===== 添加书籍弹窗 ===== */}
      {showAddBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">添加书籍</h3>
              <button onClick={() => setShowAddBook(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">书名 *</label>
                <input
                  type="text" placeholder="书名"
                  value={bookForm.title}
                  onChange={e => setBookForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">作者</label>
                <input
                  type="text" placeholder="作者名"
                  value={bookForm.author}
                  onChange={e => setBookForm(f => ({ ...f, author: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">书籍类型</label>
                <div className="flex gap-2">
                  {(['paper', 'ebook'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setBookForm(f => ({ ...f, type: t }))}
                      className="flex-1 py-2 rounded-xl text-sm transition-all"
                      style={bookForm.type === t ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : { background: 'rgba(255,255,255,0.05)' }}
                    >
                      {t === 'paper' ? '📘 纸质书' : '📱 电子书'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">总页数</label>
                <input
                  type="number" placeholder="0"
                  value={bookForm.totalPages || ''}
                  onChange={e => setBookForm(f => ({ ...f, totalPages: parseInt(e.target.value) || 0 }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">阅读状态</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['want', 'reading', 'done'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => setBookForm(f => ({ ...f, status: s }))}
                      className="py-2 rounded-xl text-xs transition-all"
                      style={bookForm.status === s ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : { background: 'rgba(255,255,255,0.05)' }}
                    >
                      {BOOK_STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleAddBook}
              disabled={!bookForm.title.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 添加书籍
            </button>
          </div>
        </div>
      )}

      {/* ===== 添加媒体弹窗 ===== */}
      {showAddMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">添加记录</h3>
              <button onClick={() => setShowAddMedia(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">类型</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(MEDIA_TYPE_CONFIG) as MediaType[]).map(type => (
                    <button
                      key={type}
                      onClick={() => setMediaForm(f => ({ ...f, type }))}
                      className="py-2 rounded-xl text-xs transition-all"
                      style={mediaForm.type === type ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : { background: 'rgba(255,255,255,0.05)' }}
                    >
                      {MEDIA_TYPE_CONFIG[type].icon} {MEDIA_TYPE_CONFIG[type].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">名称 *</label>
                <input
                  type="text"
                  placeholder="名称"
                  value={mediaForm.title}
                  onChange={e => setMediaForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">进度</label>
                <input
                  type="text"
                  placeholder="如：第3集、第5章..."
                  value={mediaForm.progress}
                  onChange={e => setMediaForm(f => ({ ...f, progress: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">状态</label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: 'want', label: '想看' },
                    { value: 'watching', label: '在看' },
                    { value: 'done', label: '看完' },
                  ] as const).map(s => (
                    <button
                      key={s.value}
                      onClick={() => setMediaForm(f => ({ ...f, status: s.value }))}
                      className="py-2 rounded-xl text-xs transition-all"
                      style={mediaForm.status === s.value ? {
                        background: 'linear-gradient(135deg,#3b82f6,#60a5fa)',
                      } : { background: 'rgba(255,255,255,0.05)' }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">评分</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button
                      key={s}
                      onClick={() => setMediaForm(f => ({ ...f, rating: s }))}
                      className="text-2xl transition-all"
                      style={{ color: s <= mediaForm.rating ? '#fbbf24' : 'rgba(255,255,255,0.2)' }}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleAddMedia}
              disabled={!mediaForm.title.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 添加记录
            </button>
          </div>
        </div>
      )}

      {/* ===== 笔记编辑弹窗 ===== */}
      {showNoteEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">
                {selectedNote ? '编辑小记' : '新建小记'}
              </h3>
              <button
                onClick={() => { setShowNoteEditor(false); setSelectedNote(null) }}
                className="text-blue-200/60 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">文件夹 *</label>
                  <select
                    value={noteForm.folder}
                    onChange={e => setNoteForm(f => ({ ...f, folder: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-white outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      colorScheme: 'dark',
                    }}
                  >
                    <option value="">选择文件夹</option>
                    {folders.map(f => (
                      <option key={f.id} value={f.name}>{f.icon} {f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-blue-200/80 mb-2 block">标签（逗号分隔）</label>
                  <input
                    type="text"
                    placeholder="如：成长, 哲学"
                    value={noteForm.tags}
                    onChange={e => setNoteForm(f => ({ ...f, tags: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                  />
                </div>
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">标题 *</label>
                <input
                  type="text"
                  placeholder="给这条小记起个标题..."
                  value={noteForm.title}
                  onChange={e => setNoteForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">内容</label>
                <textarea
                  rows={8}
                  placeholder="记录你的想法..."
                  value={noteForm.content}
                  onChange={e => setNoteForm(f => ({ ...f, content: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl text-white placeholder-white/40 outline-none resize-none text-sm leading-relaxed"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => { setShowNoteEditor(false); setSelectedNote(null) }}
                className="flex-1 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(255,255,255,0.05)' }}
              >
                取消
              </button>
              <button
                onClick={handleSaveNote}
                disabled={!noteForm.title.trim() || !noteForm.folder}
                className="flex-1 btn-primary py-3 rounded-xl text-sm font-medium disabled:opacity-50"
              >
                💾 保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== 新建文件夹弹窗 ===== */}
      {showAddFolder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        >
          <div className="glass rounded-3xl p-8 w-full max-w-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">新建文件夹</h3>
              <button onClick={() => setShowAddFolder(false)} className="text-blue-200/60 hover:text-white text-2xl">×</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">文件夹名称</label>
                <input
                  type="text"
                  placeholder="名称..."
                  value={folderForm.name}
                  onChange={e => setFolderForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl text-white placeholder-white/40 outline-none"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
                />
              </div>

              <div>
                <label className="text-sm text-blue-200/80 mb-2 block">选择图标</label>
                <div className="grid grid-cols-5 gap-2">
                  {FOLDER_ICONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setFolderForm(f => ({ ...f, icon }))}
                      className="p-2 rounded-lg text-2xl text-center transition-all"
                      style={folderForm.icon === icon ? {
                        background: 'rgba(96,165,250,0.3)',
                        border: '1px solid #60a5fa',
                      } : {
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid transparent',
                      }}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleAddFolder}
              disabled={!folderForm.name.trim()}
              className="btn-primary w-full py-3 rounded-xl font-medium mt-6 disabled:opacity-50"
            >
              ✅ 创建文件夹
            </button>
          </div>
        </div>
      )}
    </div>
  )
}