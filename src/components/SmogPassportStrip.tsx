import React, { useState } from 'react';
import { Plus, Trash2, UserCheck, Users } from 'lucide-react';
import {
  AGE_BAND_LABELS,
  buildMemberProfile,
  getMemberOutdoorStatus,
  ROUTINE_LABELS,
} from '../lib/passport.ts';
import type {
  AgeBand,
  HealthCondition,
  HouseholdMember,
  MemberRoutine,
} from '../types/cleanbreath.ts';

interface SmogPassportStripProps {
  members: HouseholdMember[];
  currentAqi: number;
  selectedMemberId: string | 'family';
  onSelectMemberPlan: (memberId: string | 'family') => void;
  onAddMember: (member: HouseholdMember) => void;
  onRemoveMember: (memberId: string) => void;
}

export const SmogPassportStrip: React.FC<SmogPassportStripProps> = ({
  members,
  currentAqi,
  selectedMemberId,
  onSelectMemberPlan,
  onAddMember,
  onRemoveMember,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [ageBand, setAgeBand] = useState<AgeBand>('child_6_12');
  const [routine, setRoutine] = useState<MemberRoutine>('school');
  const [conditions, setConditions] = useState<HealthCondition[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const toggleCondition = (cond: HealthCondition) => {
    setConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setFormError('Please enter a name (at least 2 characters).');
      return;
    }
    const created = buildMemberProfile({
      id: `mem-${Date.now()}`,
      name: trimmed,
      ageBand,
      ageLabel: AGE_BAND_LABELS[ageBand],
      conditions,
      routine,
    });
    onAddMember(created);
    setNewName('');
    setConditions([]);
    setFormError(null);
    setShowAddForm(false);
  };

  return (
    <section
      aria-labelledby="smog-passport-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="smog-passport-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Family Smog Passport
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Transparent per-person AQI limits. Select a member to view their tailored daily plan or stay on the merged family plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectMemberPlan('family')}
            aria-pressed={selectedMemberId === 'family'}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold min-h-[34px] transition-colors ${
              selectedMemberId === 'family'
                ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Merged Family Plan
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 min-h-[34px]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Person
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSaveMember}
          className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="member-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Name
              </label>
              <input
                id="member-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Meera"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white min-h-[40px]"
              />
            </div>

            <div>
              <label
                htmlFor="member-age"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Age Band
              </label>
              <select
                id="member-age"
                value={ageBand}
                onChange={(e) => setAgeBand(e.target.value as AgeBand)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white min-h-[40px]"
              >
                {(Object.keys(AGE_BAND_LABELS) as AgeBand[]).map((band) => (
                  <option key={band} value={band}>
                    {AGE_BAND_LABELS[band]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="member-routine"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Day Routine
              </label>
              <select
                id="member-routine"
                value={routine}
                onChange={(e) => setRoutine(e.target.value as MemberRoutine)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white min-h-[40px]"
              >
                {(Object.keys(ROUTINE_LABELS) as MemberRoutine[]).map((rt) => (
                  <option key={rt} value={rt}>
                    {ROUTINE_LABELS[rt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Sensitivities:
            </span>
            {(['asthma', 'copd', 'heart', 'pregnancy'] as HealthCondition[]).map((c) => {
              const active = conditions.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCondition(c)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize min-h-[34px] ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>

          {formError && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 min-h-[38px]"
            >
              Save Member
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 min-h-[38px]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {members.map((member) => {
          const status = getMemberOutdoorStatus(member, currentAqi);
          const isSelected = selectedMemberId === member.id;
          const statusTextColor =
            status === 'Stay in'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
              : status === 'Short outings only'
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
          const topBarColor =
            status === 'Stay in'
              ? 'bg-rose-500'
              : status === 'Short outings only'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

          return (
            <article
              key={member.id}
              className={`rounded-lg border p-4 flex flex-col justify-between transition-colors overflow-hidden ${
                isSelected
                  ? 'border-amber-400 bg-amber-50/30 dark:border-amber-500 dark:bg-amber-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50'
              }`}
            >
              <div>
                <div aria-hidden="true" className={`h-[3px] -mx-4 -mt-4 mb-3 ${topBarColor}`} />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {member.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {member.ageLabel} · {ROUTINE_LABELS[member.routine]}
                    </p>
                  </div>

                  <span className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${statusTextColor}`}>
                    {status}
                  </span>
                </div>

                <p className="mt-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {member.ruleExplanation}
                </p>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    onSelectMemberPlan(isSelected ? 'family' : member.id)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300 min-h-[30px]"
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {isSelected ? 'Viewing personal plan' : `View ${member.name}'s plan`}
                </button>

                {members.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveMember(member.id)}
                    aria-label={`Remove ${member.name}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600 min-h-[30px] min-w-[30px] flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
