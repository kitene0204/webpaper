import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { StudentBar } from './components/StudentBar';
import { RollingBoard } from './components/RollingBoard';
import { StudentModal } from './components/StudentModal';
import { ThemeSettingsModal } from './components/ThemeSettingsModal';
import { MessageComposerModal } from './components/MessageComposerModal';
import { GoogleAppsScriptModal } from './components/GoogleAppsScriptModal';
import { ImageExportModal } from './components/ImageExportModal';
import { ShareLinkModal } from './components/ShareLinkModal';

import { Student, Message, RollingSettings, ThemeId, StudentBoardConfig, LayoutId, FontId } from './types';
import { THEMES, isHonorificTarget, getDefaultSubtitle } from './constants/themes';
import { GasService } from './services/gasService';
import { Sparkles, Database, Plus, RefreshCw, PenTool } from 'lucide-react';

function buildSettingsForStudent(
  student: Student,
  savedCfg: StudentBoardConfig | undefined,
  fallback: RollingSettings,
  urlSettings?: Partial<RollingSettings>,
  defaultThemeFallback: ThemeId = 'birthday'
): RollingSettings {
  const themeId =
    (urlSettings?.theme as ThemeId | undefined) ||
    savedCfg?.theme ||
    student.customTheme ||
    defaultThemeFallback;
  const themeObj = THEMES[themeId] || THEMES.birthday;

  const isHon =
    typeof urlSettings?.honorificMode === 'boolean'
      ? urlSettings.honorificMode
      : typeof savedCfg?.honorificMode === 'boolean'
        ? savedCfg.honorificMode
        : typeof student.isHonorific === 'boolean'
          ? student.isHonorific
          : isHonorificTarget(student.name);

  const sameThemeAsSaved = Boolean(savedCfg && savedCfg.theme === themeId);

  const schoolClass =
    urlSettings?.schoolClass ||
    savedCfg?.schoolClass ||
    (student.gradeClass && student.gradeClass !== '우리 반' ? student.gradeClass : undefined) ||
    fallback.schoolClass ||
    student.gradeClass ||
    '우리 반';

  const boardTitle =
    urlSettings?.boardTitle ||
    (sameThemeAsSaved ? savedCfg?.boardTitle : undefined) ||
    themeObj.defaultTitleTemplate(student.name, isHon);

  const boardSubtitle =
    urlSettings?.boardSubtitle ||
    (sameThemeAsSaved ? savedCfg?.boardSubtitle : undefined) ||
    getDefaultSubtitle(themeId, isHon);

  const titleColor =
    urlSettings?.titleColor ||
    (sameThemeAsSaved ? savedCfg?.titleColor : undefined) ||
    themeObj.primaryColor;

  return {
    ...fallback,
    targetStudentName: student.name,
    theme: themeId,
    layout: (urlSettings?.layout as LayoutId | undefined) || savedCfg?.layout || fallback.layout,
    font: (urlSettings?.font as FontId | undefined) || savedCfg?.font || fallback.font,
    schoolClass,
    boardTitle,
    boardSubtitle,
    titleColor,
    honorificMode: isHon,
    showDate: savedCfg?.showDate ?? fallback.showDate,
    showAuthorBadge: savedCfg?.showAuthorBadge ?? fallback.showAuthorBadge,
    bgTexture: savedCfg?.bgTexture || fallback.bgTexture,
  };
}

export default function App() {
  const [students, setStudents] = useState<Student[]>([]);
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isConnectedToGas, setIsConnectedToGas] = useState<boolean>(GasService.isConnected());
  const [studentConfigs, setStudentConfigs] = useState<Record<string, StudentBoardConfig>>(() =>
    GasService.getLocalStudentConfigs()
  );
  const currentStudentNameRef = useRef<string | null>(null);
  const messagesRequestIdRef = useRef<number>(0);
  const loadedInitialStudentRef = useRef<string | null>(null);

  useEffect(() => {
    currentStudentNameRef.current = currentStudent?.name || null;
  }, [currentStudent]);

  // Board display settings (persisted across sessions + hydrated from shared link URL / per-student config)
  const [settings, setSettings] = useState<RollingSettings>(() => {
    const saved = GasService.getLocalSettings();
    const { urlSettings, targetStudent } = GasService.initFromUrl();
    const localConfigs = GasService.getLocalStudentConfigs();
    const recipient = targetStudent || saved?.targetStudentName;
    const studentCfg = recipient ? localConfigs[recipient] : undefined;
    const merged = { ...saved, ...studentCfg, ...urlSettings };
    const defaultTheme = (merged?.theme as ThemeId) || 'birthday';
    const isHon = merged?.honorificMode ?? (recipient ? isHonorificTarget(recipient) : false);

    return {
      theme: defaultTheme,
      layout: (merged?.layout as any) || 'sticky',
      font: (merged?.font as any) || 'himelody',
      schoolClass: merged?.schoolClass || '우리 반',
      boardTitle: merged?.boardTitle || (recipient ? THEMES[defaultTheme].defaultTitleTemplate(recipient, isHon) : '🎂 김민준의 특별한 생일을 축하해! 🎉'),
      boardSubtitle: merged?.boardSubtitle || getDefaultSubtitle(defaultTheme, isHon),
      showDate: merged?.showDate ?? true,
      showAuthorBadge: merged?.showAuthorBadge ?? true,
      bgTexture: merged?.bgTexture || 'dots',
      titleColor: merged?.titleColor || THEMES[defaultTheme].primaryColor,
      honorificMode: isHon,
      targetStudentName: recipient,
    };
  });

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isGasModalOpen, setIsGasModalOpen] = useState(false);
  const [isComposeModalOpen, setIsComposeModalOpen] = useState(false);
  const [isImageExportOpen, setIsImageExportOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);

  // Active theme object
  const currentTheme = THEMES[settings.theme] || THEMES.birthday;

  // Load messages for current student (latest request wins)
  const loadMessages = useCallback(async (student: Student) => {
    const reqId = ++messagesRequestIdRef.current;
    try {
      const msgs = await GasService.getMessages(student.name);
      if (reqId === messagesRequestIdRef.current) {
        setMessages(msgs);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, []);

  // Load students and per-student board configs initially
  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const { targetStudent, isNewGasConnected, urlSettings } = GasService.initFromUrl();
      if (isNewGasConnected) {
        setIsConnectedToGas(true);
      }

      const [rawStudentList, boardConfigs] = await Promise.all([
        GasService.getStudents(),
        GasService.getBoardConfigs(),
      ]);

      let studentList = rawStudentList.map((s) => {
        const cfg = boardConfigs[s.name];
        if (!cfg) return s;
        return {
          ...s,
          customTheme: cfg.theme || s.customTheme,
          isHonorific: typeof cfg.honorificMode === 'boolean' ? cfg.honorificMode : s.isHonorific,
          gradeClass: cfg.schoolClass || s.gradeClass,
        };
      });

      setStudentConfigs(boardConfigs);
      const saved = GasService.getLocalSettings();

      // If a specific student was requested in URL (?to=강경욱 선생님)
      if (targetStudent) {
        let found = studentList.find((s) => s.name === targetStudent);
        const urlThemeId = urlSettings?.theme as ThemeId | undefined;
        const activeClass =
          urlSettings?.schoolClass ||
          boardConfigs[targetStudent]?.schoolClass ||
          saved?.schoolClass ||
          '우리 반';

        if (!found) {
          const res = await GasService.addStudent(targetStudent, activeClass, urlThemeId || 'farewell');
          found = res.student;
          const refreshed = await GasService.getStudents();
          studentList = refreshed.map((s) => {
            const cfg = boardConfigs[s.name];
            if (!cfg) return s;
            return {
              ...s,
              customTheme: cfg.theme || s.customTheme,
              isHonorific: typeof cfg.honorificMode === 'boolean' ? cfg.honorificMode : s.isHonorific,
              gradeClass: cfg.schoolClass || s.gradeClass,
            };
          });
          found = studentList.find((s) => s.name === targetStudent) || found;
        }

        loadedInitialStudentRef.current = found.name;
        setStudents(studentList);
        setCurrentStudent(found);

        const savedCfg = boardConfigs[found.name];
        setSettings((prev) => {
          const updated = buildSettingsForStudent(found!, savedCfg, prev, urlSettings, 'farewell');
          GasService.saveLocalSettings(updated);
          return updated;
        });
        await loadMessages(found);
        return;
      }

      setStudents(studentList);
      if (studentList.length > 0) {
        const refName = currentStudentNameRef.current;
        const savedName = saved?.targetStudentName;

        let initial =
          (refName && studentList.find((s) => s.name === refName)) ||
          (savedName && studentList.find((s) => s.name === savedName)) ||
          undefined;

        if (!initial) {
          let latestConfigured: Student | undefined;
          let latestTs = -1;
          for (const s of studentList) {
            const cfg = boardConfigs[s.name];
            if (!cfg) continue;
            const ts = cfg.updatedAt ? Date.parse(cfg.updatedAt) || 0 : 0;
            if (ts > latestTs) {
              latestTs = ts;
              latestConfigured = s;
            }
          }
          initial = latestConfigured;
        }

        if (!initial) {
          initial = studentList.find((s) => s.messageCount > 0) || studentList[0];
        }

        loadedInitialStudentRef.current = initial.name;
        setCurrentStudent(initial);
        const savedCfg = boardConfigs[initial.name];
        setSettings((prev) => {
          const updated = buildSettingsForStudent(initial!, savedCfg, prev, urlSettings, 'birthday');
          GasService.saveLocalSettings(updated);
          return updated;
        });
        await loadMessages(initial);
      }
    } finally {
      setLoading(false);
    }
  }, [loadMessages]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    if (currentStudent) {
      if (loadedInitialStudentRef.current === currentStudent.name) {
        loadedInitialStudentRef.current = null;
        return;
      }
      loadMessages(currentStudent);
    }
  }, [currentStudent, loadMessages]);

  // Handle student selection without clobbering their saved board design/title
  const handleSelectStudent = (student: Student) => {
    setCurrentStudent(student);
    const savedCfg = studentConfigs[student.name] || GasService.getLocalStudentConfig(student.name);
    setSettings((prev) => {
      const updated = buildSettingsForStudent(student, savedCfg, prev);
      GasService.saveLocalSettings(updated);
      return updated;
    });
  };

  // Add single student
  const handleAddStudent = async (name: string, gradeClass: string, theme?: ThemeId) => {
    const res = await GasService.addStudent(name, gradeClass, theme);
    if (res.success) {
      const appliedTheme = theme || 'birthday';
      const isHon = isHonorificTarget(res.student.name);
      const nextSettings: RollingSettings = {
        ...settings,
        targetStudentName: res.student.name,
        theme: appliedTheme,
        schoolClass: gradeClass || settings.schoolClass || '우리 반',
        honorificMode: isHon,
        boardTitle: THEMES[appliedTheme].defaultTitleTemplate(res.student.name, isHon),
        boardSubtitle: getDefaultSubtitle(appliedTheme, isHon),
        titleColor: THEMES[appliedTheme].primaryColor,
      };
      const cfg = GasService.extractBoardConfig(nextSettings, res.student.name);
      currentStudentNameRef.current = res.student.name;
      setCurrentStudent(res.student);
      setSettings(nextSettings);
      setStudentConfigs((prev) => ({ ...prev, [res.student.name]: cfg }));
      GasService.saveLocalSettings(nextSettings);
      await GasService.saveStudentBoardConfig(res.student.name, nextSettings);
      await loadStudents();
    }
  };

  // Bulk add students
  const handleAddBulkStudents = async (names: string[], gradeClass: string) => {
    for (const name of names) {
      await GasService.addStudent(name, gradeClass);
    }
    await loadStudents();
  };

  // Delete student
  const handleDeleteStudent = async (name: string) => {
    await GasService.deleteStudent(name);
    const updated = await GasService.getStudents();
    setStudents(updated);
    if (currentStudent?.name === name) {
      if (updated.length > 0) {
        handleSelectStudent(updated[0]);
      } else {
        setCurrentStudent(null);
        setMessages([]);
      }
    }
  };

  // Clear sample dummy students
  const handleClearSampleStudents = async () => {
    const updated = GasService.clearSampleStudents();
    setStudents(updated);
    if (updated.length > 0) {
      handleSelectStudent(updated[0]);
    } else {
      setCurrentStudent(null);
      setMessages([]);
    }
  };

  // Add message
  const handleAddMessage = async (msgData: Omit<Message, 'id' | 'createdAt'>) => {
    const res = await GasService.addMessage(msgData);
    if (res.success) {
      // Reload messages for target student
      if (currentStudent && currentStudent.name === msgData.studentName) {
        setMessages((prev) => [res.message, ...prev]);
        setStudents((prev) =>
          prev.map((s) =>
            s.name === currentStudent.name ? { ...s, messageCount: s.messageCount + 1 } : s
          )
        );
      } else {
        // Find recipient and switch
        const target = students.find((s) => s.name === msgData.studentName);
        if (target) {
          setCurrentStudent(target);
          loadMessages(target);
        }
      }
    }
  };

  // Delete message
  const handleDeleteMessage = async (msgId: string) => {
    if (!currentStudent) return;
    await GasService.deleteMessage(currentStudent.name, msgId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    setStudents((prev) =>
      prev.map((s) =>
        s.name === currentStudent.name
          ? { ...s, messageCount: Math.max(0, s.messageCount - 1) }
          : s
      )
    );
  };

  // Update message (author name, content, sticker, color, font)
  const handleUpdateMessage = async (
    msgId: string,
    updates: Partial<Omit<Message, 'id' | 'studentName'>>
  ) => {
    if (!currentStudent) return;
    const res = await GasService.updateMessage(currentStudent.name, msgId, updates);
    if (res.success && res.message) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, ...updates } : m))
      );
    }
  };

  const handleOpenEditMessage = (msg: Message) => {
    setEditingMessage(msg);
    setIsComposeModalOpen(true);
  };

  // Handle saving design/theme settings with instant sync to recipient student & Google Sheets persistence
  const handleSaveThemeSettings = async (newSettings: RollingSettings, newRecipientName?: string) => {
    const targetName = (newRecipientName || newSettings.targetStudentName || currentStudent?.name || '').trim();
    const isHon = Boolean(newSettings.honorificMode);
    const chosenClass = (newSettings.schoolClass || '').trim() || '우리 반';
    
    // 1. Immediately persist settings in state and local storage
    const mergedSettings: RollingSettings = {
      ...newSettings,
      schoolClass: chosenClass,
      honorificMode: isHon,
      targetStudentName: targetName || newSettings.targetStudentName,
    };
    setSettings(mergedSettings);
    GasService.saveLocalSettings(mergedSettings);

    // 2. Sync class name across all students in the class
    GasService.updateAllStudentsGradeClass(chosenClass);
    setStudents((prev) => prev.map((s) => ({ ...s, gradeClass: chosenClass })));

    if (targetName) {
      const cfg = GasService.extractBoardConfig(mergedSettings, targetName);
      setStudentConfigs((prev) => ({ ...prev, [targetName]: cfg }));

      // 1. If recipient matches current student, sync class & honorific
      if (currentStudent && currentStudent.name === targetName) {
        const updated: Student = {
          ...currentStudent,
          gradeClass: chosenClass,
          isHonorific: isHon,
          customTheme: mergedSettings.theme,
        };
        currentStudentNameRef.current = updated.name;
        setCurrentStudent(updated);
        setStudents((prev) => {
          const next = prev.map((s) =>
            s.name === targetName ? updated : { ...s, gradeClass: chosenClass }
          );
          GasService.saveLocalStudents(next);
          return next;
        });
        await GasService.saveStudentBoardConfig(targetName, mergedSettings);
        return;
      }

      // 2. If student with targetName already exists in student list, select them
      const existing = students.find((s) => s.name === targetName);
      if (existing) {
        const updated: Student = {
          ...existing,
          gradeClass: chosenClass,
          isHonorific: isHon,
          customTheme: mergedSettings.theme,
        };
        currentStudentNameRef.current = updated.name;
        setCurrentStudent(updated);
        loadMessages(updated);
        setStudents((prev) => {
          const next = prev.map((s) =>
            s.name === targetName ? updated : { ...s, gradeClass: chosenClass }
          );
          GasService.saveLocalStudents(next);
          return next;
        });
        await GasService.saveStudentBoardConfig(targetName, mergedSettings);
        return;
      }

      // 3. If new recipient name, rename/migrate active student or create student
      if (currentStudent) {
        const oldName = currentStudent.name;
        const updated = await GasService.renameStudent(
          oldName,
          targetName,
          chosenClass,
          mergedSettings.theme
        );
        updated.isHonorific = isHon;
        currentStudentNameRef.current = updated.name;
        setStudentConfigs((prev) => {
          const next = { ...prev };
          delete next[oldName];
          next[targetName] = cfg;
          return next;
        });
        setStudents((prev) => {
          const next = prev.map((s) =>
            s.name === oldName ? updated : { ...s, gradeClass: chosenClass }
          );
          GasService.saveLocalStudents(next);
          return next;
        });
        setCurrentStudent(updated);
        loadMessages(updated);
        await GasService.saveStudentBoardConfig(targetName, mergedSettings);
      } else {
        const res = await GasService.addStudent(
          targetName,
          chosenClass,
          mergedSettings.theme
        );
        res.student.isHonorific = isHon;
        currentStudentNameRef.current = res.student.name;
        setStudents((prev) => {
          const next = [...prev.map((s) => ({ ...s, gradeClass: chosenClass })), res.student];
          GasService.saveLocalStudents(next);
          return next;
        });
        setCurrentStudent(res.student);
        loadMessages(res.student);
        await GasService.saveStudentBoardConfig(targetName, mergedSettings);
      }
    }
  };

  // Connection updated handler
  const handleConnectionUpdated = () => {
    setIsConnectedToGas(GasService.isConnected());
    loadStudents();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-noto">
      {/* Top Navbar */}
      <Navbar
        currentStudent={currentStudent}
        students={students}
        currentTheme={currentTheme}
        settings={settings}
        isConnectedToGas={isConnectedToGas}
        activeView="board"
        onSelectStudent={handleSelectStudent}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenStudentModal={() => setIsStudentModalOpen(true)}
        onOpenGasModal={() => setIsGasModalOpen(true)}
        onOpenComposeModal={() => {
          setEditingMessage(null);
          setIsComposeModalOpen(true);
        }}
        onOpenShareModal={() => setIsShareModalOpen(true)}
        onExportImage={() => setIsImageExportOpen(true)}
        onToggleView={() => {}}
      />

      {/* Horizontal Student Quick Bar */}
      <StudentBar
        students={students}
        currentStudent={currentStudent}
        currentTheme={currentTheme}
        onSelectStudent={handleSelectStudent}
        onOpenAddStudent={() => setIsStudentModalOpen(true)}
      />

      {/* Notice Banner if running in Local/Preview mode */}
      {!isConnectedToGas && (
        <div className="bg-gradient-to-r from-[#FFFDE8] to-[#FFF6A9]/50 border-b border-[#FFCA88]/70 px-4 py-2 text-xs text-[#6d4411] flex items-center justify-between">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#DE7272] animate-pulse" />
              <span>
                현재 <strong>로컬 브라우저 모드</strong>로 작동 중입니다. 구글 스프레드시트와 학생별 탭을 실시간 연동하려면
              </span>
              <button
                type="button"
                onClick={() => setIsGasModalOpen(true)}
                className="underline font-bold text-[#DE7272] hover:text-[#c45353] ml-1 cursor-pointer"
              >
                [Code.gs 연동 가이드]
              </button>
              <span>를 확인하세요.</span>
            </div>
            <button
              type="button"
              onClick={() => setIsGasModalOpen(true)}
              className="px-3 py-1 rounded-lg bg-[#FFCA88] hover:bg-[#f5bb73] text-[#5a2e0a] font-bold text-[11px] transition-colors cursor-pointer border border-[#FFCA88]"
            >
              구글 시트 연동하기
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {loading ? (
          <div className="py-32 text-center">
            <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700 font-jua">
              롤링페이퍼 데이터를 불러오는 중입니다...
            </p>
          </div>
        ) : (
          <RollingBoard
            currentStudent={currentStudent}
            messages={messages}
            currentTheme={currentTheme}
            settings={settings}
            onOpenCompose={() => {
              setEditingMessage(null);
              setIsComposeModalOpen(true);
            }}
            onEditMessage={handleOpenEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onExportImage={() => setIsImageExportOpen(true)}
          />
        )}
      </main>

      {/* Modals */}
      <StudentModal
        isOpen={isStudentModalOpen}
        onClose={() => setIsStudentModalOpen(false)}
        students={students}
        currentStudent={currentStudent}
        onSelectStudent={handleSelectStudent}
        onAddStudent={handleAddStudent}
        onAddBulkStudents={handleAddBulkStudents}
        onDeleteStudent={handleDeleteStudent}
        onClearSampleStudents={handleClearSampleStudents}
        isConnectedToGas={isConnectedToGas}
        schoolClass={settings.schoolClass}
        settings={settings}
      />

      <ThemeSettingsModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        settings={settings}
        currentStudent={currentStudent}
        onSaveSettings={handleSaveThemeSettings}
      />

      <MessageComposerModal
        isOpen={isComposeModalOpen}
        onClose={() => {
          setIsComposeModalOpen(false);
          setEditingMessage(null);
        }}
        students={students}
        currentStudent={currentStudent}
        currentTheme={currentTheme}
        settings={settings}
        onSubmitMessage={handleAddMessage}
        editingMessage={editingMessage}
        onUpdateMessage={handleUpdateMessage}
      />

      <GoogleAppsScriptModal
        isOpen={isGasModalOpen}
        onClose={() => setIsGasModalOpen(false)}
        onConnectionUpdated={handleConnectionUpdated}
      />

      <ImageExportModal
        isOpen={isImageExportOpen}
        onClose={() => setIsImageExportOpen(false)}
        currentStudent={currentStudent}
        currentTheme={currentTheme}
        settings={settings}
      />

      <ShareLinkModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        currentStudent={currentStudent}
        settings={settings}
      />
    </div>
  );
}
