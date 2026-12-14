import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, GraduationCap, X } from 'lucide-react';
import { UserProfile } from '../types';
import { uploadProfileImage } from '../services/db';
import { auth } from '../firebase';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
  onCancel?: () => void;
}

const TOTAL_STEPS = 3;

const STEP_META = [
  {
    id: 1,
    label: 'About you',
    eyebrow: 'Step 1 of 3',
    title: 'Tell me a bit about yourself',
    subtitle: 'I will use this to personalize your study space and academic roadmap.',
  },
  {
    id: 2,
    label: 'Study pace',
    eyebrow: 'Step 2 of 3',
    title: 'Set your rhythm and goals',
    subtitle: 'Balanced targets help you stay consistent without burning out.',
  },
  {
    id: 3,
    label: 'Learning style',
    eyebrow: 'Step 3 of 3',
    title: 'How do you learn best?',
    subtitle: 'Pick the approach and weekly commitment that feels realistic.',
  },
];

const LEARNING_STYLES = [
  { id: 'Reading', label: 'Reading & Notes', desc: 'Structured summaries and written guides' },
  { id: 'Videos', label: 'Visual & Video', desc: 'Walkthroughs, diagrams, and animations' },
  { id: 'Practice', label: 'Active Practice', desc: 'Quizzes, problem sets, and recall drills' },
  { id: 'Mixed', label: 'Balanced Mix', desc: 'A blend of reading, visuals, and practice' },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete, onCancel }) => {
  const [step, setStep] = useState(1);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Step 1: Student Profile
  const [name, setName] = useState(() => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      try {
        const pending = localStorage.getItem(`ilmora_pending_signup_${uid}`);
        if (pending) {
          const parsed = JSON.parse(pending);
          if (parsed?.name) return parsed.name as string;
        }
      } catch {
        // ignore storage errors
      }
    }
    return auth.currentUser?.displayName || '';
  });
  const [avatar, setAvatar] = useState('');
  const [university, setUniversity] = useState('');
  const [course, setCourse] = useState('');
  const [semester, setSemester] = useState('Semester 1');

  // Step 2: Goals & Rhythm
  const [targetCGPA, setTargetCGPA] = useState('');
  const [dailyStudyGoal, setDailyStudyGoal] = useState('2');
  const [preferredStudyHours, setPreferredStudyHours] = useState('Morning');
  const [studyBest, setStudyBest] = useState('Morning');

  // Step 3: Challenge & Learning Style
  const [challenge, setChallenge] = useState('Procrastination');
  const [dailyHours, setDailyHours] = useState('2-4 Hours');
  const [learningStyle, setLearningStyle] = useState('Mixed');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && auth.currentUser) {
      const file = e.target.files[0];
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        setUploadError('Supports JPG, PNG, or WEBP.');
        return;
      }

      setIsUploading(true);
      setUploadError('');
      try {
        const url = await uploadProfileImage(auth.currentUser.uid, file);
        setAvatar(url);
      } catch (error) {
        console.error('Upload failed', error);
        setUploadError('Failed to upload image.');
      } finally {
        setIsUploading(false);
      }
    } else if (!auth.currentUser) {
      setUploadError('Please login to upload images.');
    }
  };

  const getInitials = (nameStr: string) => {
    const parts = nameStr.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return 'KK';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const handleComplete = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');

    try {
      await onComplete({
        id: auth.currentUser?.uid || Date.now().toString(),
        name: name.trim() || 'Student',
        avatar,
        stressLevel: 3,
        learningStyle: [learningStyle],
        mainWorry: challenge,
        exams: [],
        dailySchedule: [],
        totalStudyTime: 0,

        university: university.trim(),
        course: course.trim(),
        semester,
        targetCGPA: parseFloat(targetCGPA) || 3.5,
        dailyStudyGoal: parseFloat(dailyStudyGoal) || 2,
        preferredStudyHours,

        academicPersonality: {
          studyBest,
          challenge,
          dailyHours,
          learningStyle,
        },

        moodLogs: [],
        streakFreezeCount: 1,
        streakFreezeLastUsed: '',
        studyStreak: 0,
        bestStreak: 0,
        totalStudyHours: 0,
        studySessionsCompleted: 0,
        achievements: [],
        goalCompletionRate: 0,
        tasksCompletedCount: 0,
        lastActiveDate: new Date().toISOString().split('T')[0],

        focusProfile: 'Analyzing behavior...',
        motivationProfile: 'Analyzing behavior...',
        burnoutRiskScore: 10,
        stressTrend: [0],
        consistencyScore: 100,
        adaptiveLearningProfile: 'Analyzing behavior...',
      });
    } catch (err: any) {
      console.error('Error creating profile:', err);
      setSubmitError(err.message || 'Failed to create profile. Please try again.');
      setIsSubmitting(false);
    }
  };

  const isUrl = (str: string) =>
    str && (str.startsWith('http://') || str.startsWith('https://') || str.startsWith('data:image/'));

  const canAdvance = step !== 1 || name.trim().length > 0;
  const activeMeta = STEP_META[step - 1];
  const firstName = name.trim().split(/\s+/)[0];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdvance || isUploading) return;
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      handleComplete();
    }
  };

  const inputClass =
    'w-full h-[clamp(2.45rem,4.7vh,2.85rem)] px-3.5 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/15 transition text-[clamp(0.85rem,min(0.95vw,1.75vh),0.925rem)]';

  const labelClass =
    'block text-[clamp(0.75rem,min(0.85vw,1.55vh),0.825rem)] font-medium text-slate-700 dark:text-on-surface-variant mb-1.5';

  const renderWordmark = () => (
    <div className="inline-flex items-start select-none">
      <span className="text-[clamp(1.5rem,min(2.2vw,3.4vh),2rem)] font-extrabold tracking-tight leading-none">
        <span className="text-on-primary-fixed dark:text-primary-fixed">ilmo</span>
        <span className="text-on-primary-fixed-variant dark:text-primary">raa</span>
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 36 32"
        className="w-5 h-5 -mt-1.5 ml-0.5 shrink-0 text-tertiary"
        fill="none"
      >
        <path
          d="M12 4.5L10.5 1.5M18 3.5V0.5M24 4.5L25.5 1.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M18 11.5C14.5 9.2 9.5 9 5.5 10.5V24.5C9.5 23 14.5 23.2 18 25.5C21.5 23.2 26.5 23 30.5 24.5V10.5C26.5 9 21.5 9.2 18 11.5Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M18 11.5V25.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </div>
  );

  return (
    <div className="h-screen w-full overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-background text-slate-900 dark:text-on-surface selection:bg-primary-container selection:text-on-primary-container">
      {/* Left Companion Panel (Solid, Calm, Conversational) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between h-full bg-primary-fixed/55 dark:bg-surface-container-low px-[clamp(2rem,4vw,3.75rem)] py-[clamp(1.75rem,4vh,3rem)] border-r border-[#e5e7eb] dark:border-surface-container-high">
        <div className="flex items-center justify-between">
          {renderWordmark()}
        </div>

        <div className="flex flex-col items-start my-auto py-4">
          <div className="w-[clamp(7.5rem,14vw,11rem)] mb-[clamp(1rem,2.6vh,1.75rem)]">
            <img
              src="/assets/ilmoraa-mascot.png"
              alt="ilmoraa study partner"
              className="w-full h-auto object-contain animate-freeform-float select-none"
            />
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-on-primary-fixed-variant dark:text-primary mb-2">
            {firstName ? `Welcome, ${firstName}` : 'Your AI Study Partner'}
          </p>
          <h2 className="text-[clamp(1.5rem,min(2.2vw,3.4vh),2.05rem)] font-bold leading-[1.2] tracking-tight text-slate-900 dark:text-on-surface max-w-sm">
            {step === 1 && 'Let’s set up a workspace built around how you learn.'}
            {step === 2 && 'Every great semester starts with a realistic daily rhythm.'}
            {step === 3 && 'Almost done. I’ll adapt your plans to match your style.'}
          </h2>
          <p className="mt-2.5 text-sm text-on-secondary-fixed-variant dark:text-on-surface-variant max-w-sm leading-relaxed">
            Takes under 30 seconds. You can adjust any of these preferences later in your profile.
          </p>
        </div>

        {/* Quiet Step Rail */}
        <nav aria-label="Onboarding progress" className="flex items-center gap-2">
          {STEP_META.map((item) => {
            const active = item.id === step;
            const done = item.id < step;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step || (item.id > step && canAdvance)) setStep(item.id);
                }}
                className={`min-h-0 min-w-0 h-8 px-3.5 rounded-full text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container'
                    : done
                      ? 'bg-white dark:bg-surface-container text-on-primary-fixed-variant dark:text-primary border border-[#e5e7eb] dark:border-outline-variant'
                      : 'text-on-secondary-fixed-variant dark:text-on-surface-variant hover:text-slate-900 dark:hover:text-on-surface'
                }`}
              >
                {done && <Check className="w-3 h-3 shrink-0" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Right Open Workspace */}
      <main className="lg:col-span-7 h-full flex flex-col justify-between px-6 sm:px-12 lg:px-[clamp(2.5rem,6vw,5.5rem)] py-[clamp(1.25rem,3.2vh,2.5rem)] overflow-hidden">
        {/* Top Mobile Header & Close */}
        <div className="flex items-center justify-between lg:justify-end shrink-0">
          <div className="lg:hidden">{renderWordmark()}</div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-outline">{activeMeta.eyebrow}</span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close onboarding"
                className="min-h-0 min-w-0 w-8 h-8 rounded-full text-outline hover:text-slate-900 dark:hover:text-on-surface hover:bg-slate-200/60 dark:hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleFormSubmit}
          className="w-full max-w-[520px] mx-auto my-auto flex flex-col"
        >
          <div className="mb-[clamp(1rem,2.4vh,1.75rem)]">
            <h1 className="text-[clamp(1.5rem,min(2.4vw,3.8vh),2.15rem)] font-bold tracking-tight text-slate-900 dark:text-on-surface leading-[1.18]">
              {activeMeta.title}
            </h1>
            <p className="mt-1.5 text-[clamp(0.85rem,min(0.95vw,1.75vh),0.95rem)] text-on-secondary-fixed-variant dark:text-on-surface-variant">
              {activeMeta.subtitle}
            </p>
          </div>

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-[clamp(0.8rem,1.9vh,1.15rem)] animate-fade-in">
              {/* Name + Avatar Row */}
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label htmlFor="onb-name" className={labelClass}>
                    Full Name
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                    placeholder="Karthik Kapoor"
                    autoFocus
                    required
                  />
                </div>

                <div className="relative shrink-0">
                  <label
                    title="Upload profile photo (optional)"
                    className="w-[clamp(2.45rem,4.7vh,2.85rem)] h-[clamp(2.45rem,4.7vh,2.85rem)] rounded-full bg-primary-fixed dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary-container transition-colors relative"
                  >
                    {isUrl(avatar) ? (
                      <img src={avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-on-primary-fixed-variant dark:text-primary">
                        {name.trim() ? getInitials(name) : <GraduationCap className="w-4 h-4" />}
                      </span>
                    )}
                    {isUploading && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                    />
                  </label>
                  <span className="pointer-events-none absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-on-primary-fixed-variant text-on-primary-container flex items-center justify-center">
                    <Camera className="w-2.5 h-2.5" />
                  </span>
                </div>
              </div>
              {uploadError && <p className="text-xs text-red-600 dark:text-error">{uploadError}</p>}

              <div>
                <label htmlFor="onb-university" className={labelClass}>
                  University or College
                </label>
                <input
                  id="onb-university"
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  className={inputClass}
                  placeholder="e.g., ILMORA Institute"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="onb-course" className={labelClass}>
                    Course / Degree Major
                  </label>
                  <input
                    id="onb-course"
                    type="text"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    className={inputClass}
                    placeholder="e.g., Computer Science"
                  />
                </div>

                <div>
                  <label htmlFor="onb-semester" className={labelClass}>
                    Current Semester
                  </label>
                  <select
                    id="onb-semester"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className={inputClass}
                  >
                    {[
                      'Semester 1',
                      'Semester 2',
                      'Semester 3',
                      'Semester 4',
                      'Semester 5',
                      'Semester 6',
                      'Semester 7',
                      'Semester 8',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-[clamp(0.9rem,2vh,1.35rem)] animate-fade-in">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="onb-cgpa" className={labelClass}>
                    Target CGPA
                  </label>
                  <input
                    id="onb-cgpa"
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={targetCGPA}
                    onChange={(e) => setTargetCGPA(e.target.value)}
                    className={inputClass}
                    placeholder="3.8"
                  />
                </div>

                <div>
                  <label htmlFor="onb-goal" className={labelClass}>
                    Daily Study Goal (Hours)
                  </label>
                  <input
                    id="onb-goal"
                    type="number"
                    min="1"
                    max="24"
                    value={dailyStudyGoal}
                    onChange={(e) => setDailyStudyGoal(e.target.value)}
                    className={inputClass}
                    placeholder="3"
                  />
                </div>
              </div>

              <div>
                <span className={labelClass}>Preferred Study Window</span>
                <div className="flex flex-wrap gap-2">
                  {['Morning', 'Afternoon', 'Night'].map((time) => {
                    const active = preferredStudyHours === time;
                    return (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setPreferredStudyHours(time)}
                        className={`min-h-0 min-w-0 h-9 px-4 rounded-full text-xs sm:text-sm font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container border-transparent'
                            : 'bg-white dark:bg-surface-container border-[#e5e7eb] dark:border-outline-variant text-on-secondary-fixed-variant dark:text-on-surface-variant hover:border-primary-container'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{time}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className={labelClass}>When do you feel sharpest?</span>
                <div className="flex flex-wrap gap-2">
                  {['Morning', 'Afternoon', 'Evening', 'Night'].map((item) => {
                    const active = studyBest === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setStudyBest(item)}
                        className={`min-h-0 min-w-0 h-9 px-4 rounded-full text-xs sm:text-sm font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container border-transparent'
                            : 'bg-white dark:bg-surface-container border-[#e5e7eb] dark:border-outline-variant text-on-secondary-fixed-variant dark:text-on-surface-variant hover:border-primary-container'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-[clamp(0.85rem,1.8vh,1.25rem)] animate-fade-in">
              <div>
                <span className={labelClass}>What gets in the way most?</span>
                <div className="flex flex-wrap gap-2">
                  {['Procrastination', 'Focus', 'Time Management', 'Exam Anxiety'].map((item) => {
                    const active = challenge === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setChallenge(item)}
                        className={`min-h-0 min-w-0 h-9 px-4 rounded-full text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container border-transparent'
                            : 'bg-white dark:bg-surface-container border-[#e5e7eb] dark:border-outline-variant text-on-secondary-fixed-variant dark:text-on-surface-variant hover:border-primary-container'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 shrink-0" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className={labelClass}>Preferred learning style</span>
                <div className="divide-y divide-[#e5e7eb] dark:divide-surface-container-high border-y border-[#e5e7eb] dark:border-surface-container-high">
                  {LEARNING_STYLES.map((style) => {
                    const active = learningStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setLearningStyle(style.id)}
                        className="min-h-0 min-w-0 w-full py-[clamp(0.45rem,1.05vh,0.65rem)] text-left transition-colors cursor-pointer flex items-center justify-between gap-4 group"
                      >
                        <div>
                          <p
                            className={`text-sm font-medium ${
                              active
                                ? 'text-on-primary-fixed-variant dark:text-primary'
                                : 'text-slate-900 dark:text-on-surface group-hover:text-on-primary-fixed-variant'
                            }`}
                          >
                            {style.label}
                          </p>
                          <p className="text-[11px] text-on-secondary-fixed-variant dark:text-on-surface-variant">
                            {style.desc}
                          </p>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            active
                              ? 'bg-on-primary-fixed-variant dark:bg-primary-container border-transparent text-on-primary-container'
                              : 'border-[#d4d3dc] dark:border-outline-variant'
                          }`}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className={labelClass}>Realistic daily study capacity</span>
                <div className="flex flex-wrap gap-2">
                  {['1-2 Hours', '2-4 Hours', '4-6 Hours', '6+ Hours'].map((item) => {
                    const active = dailyHours === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setDailyHours(item)}
                        className={`min-h-0 min-w-0 h-8 px-3.5 rounded-full text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container border-transparent'
                            : 'bg-white dark:bg-surface-container border-[#e5e7eb] dark:border-outline-variant text-on-secondary-fixed-variant dark:text-on-surface-variant hover:border-primary-container'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 shrink-0" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {submitError && (
                <div className="p-2.5 bg-red-50 dark:bg-error-container/40 border border-red-200 dark:border-error-container rounded-xl text-center">
                  <p className="text-xs text-red-600 dark:text-error font-medium">{submitError}</p>
                </div>
              )}
            </div>
          )}

          {/* Footer Controls */}
          <div className="mt-[clamp(1.25rem,3vh,2rem)] flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                disabled={isSubmitting}
                className="min-h-0 min-w-0 inline-flex items-center gap-1.5 text-sm font-medium text-on-secondary-fixed-variant dark:text-on-surface-variant hover:text-slate-900 dark:hover:text-on-surface transition-colors cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={!canAdvance || isUploading || isSubmitting}
              className="min-h-0 min-w-0 h-[clamp(2.55rem,4.9vh,2.9rem)] px-7 rounded-full bg-on-primary-fixed-variant hover:bg-primary-container dark:bg-primary-container dark:hover:bg-on-primary-fixed-variant text-on-primary-container font-semibold text-sm shadow-[0_6px_20px_rgba(94,92,230,0.28)] hover:shadow-[0_8px_24px_rgba(94,92,230,0.42)] transition-all disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-on-primary-container border-t-transparent rounded-full animate-spin" />
                  <span>Setting up...</span>
                </>
              ) : (
                <>
                  <span>{step === TOTAL_STEPS ? 'Enter Workspace' : 'Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="shrink-0" />
      </main>
    </div>
  );
};
