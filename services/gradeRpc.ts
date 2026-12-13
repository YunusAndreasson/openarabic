import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database.types';
import type { GradePrecondition, FSRSWordUpdate } from '@/types/fsrs.types';
import { checkAuthentication, supabase } from '@/services/supabase';
import { STRINGS } from '@/constants/strings';
import { executeQuery, type RequestOptions } from '@/utils/supabaseHelpers';

// Local migration contract until the coordinator applies it and regenerates DB types.
type GradeDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: Database['public']['Functions'] & {
      grade_first_review: {
        Args: {
          p_root: number;
          p_attempt: string;
          p_expected?: Json;
          p_grade?: string;
          p_update?: Json;
          p_previous?: string;
        };
        Returns: Json;
      };
    };
  };
};
export const gradeDb = supabase as unknown as SupabaseClient<GradeDatabase>;

function conflict(): never {
  throw Object.assign(new Error(STRINGS.FIRST_REVIEW_CONFLICT), { code: '40001' });
}

/**
 * The receipt RPC checks the attempt ID before the revision, atomically.
 * Practice owns its drill locally. Each write stands alone (no p_previous),
 * using only the preceding receipt's revision for a requeued card.
 */
export async function savePracticeGrade(
  owner: string,
  root: number,
  expected: GradePrecondition,
  attempt: NonNullable<GradePrecondition['attempt']>,
  update: FSRSWordUpdate,
  request: RequestOptions,
): Promise<void> {
  const { session } = await checkAuthentication(owner);
  const bearer = `Bearer ${session.access_token}`;
  let revision = expected.revision;
  const previous = attempt.previous;
  if (previous) {
    const prior = await executeQuery(
      () =>
        gradeDb
          .rpc('grade_first_review', {
            p_root: root,
            p_attempt: previous,
          })
          .setHeader('Authorization', bearer),
      {},
      request,
    );
    if (
      !isObject(prior) ||
      prior['status'] !== 'confirmed' ||
      typeof prior['revision'] !== 'string'
    )
      conflict();
    revision = prior['revision'];
  }
  if (revision === undefined) conflict();
  const result = await executeQuery(
    () =>
      gradeDb
        .rpc('grade_first_review', {
          p_root: root,
          p_attempt: attempt.id,
          p_grade: attempt.grade,
          p_expected: { owner, revision, created: expected.created },
          p_update: { ...update },
        })
        .setHeader('Authorization', bearer),
    {},
    request,
  );
  if (isObject(result) && result['status'] === 'conflict') conflict();
  if (
    !isObject(result) ||
    result['status'] !== 'confirmed' ||
    result['attempt'] !== attempt.id ||
    result['root'] !== root ||
    result['grade'] !== attempt.grade
  ) {
    throw new Error('Unconfirmed practice grade');
  }
}

export function isObject(data: Json): data is Record<string, Json | undefined> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}
