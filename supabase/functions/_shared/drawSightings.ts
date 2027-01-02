import { supabaseAdmin } from './supabaseAdmin.ts';
import type { Logger } from './log.ts';
import { functionTelemetry } from './telemetry.ts';
import {
  decideDrawSighting,
  type DrawSighting,
  type ProvenanceDecision,
  type StoredDraw,
} from './drawProvenance.ts';

const telemetry = functionTelemetry('drawProvenance', (key) => Deno.env.get(key));

/**
 * Record what a feed says about a draw we already store, and act on it (#50).
 *
 * New draws are written with their provenance by the caller. This handles the case the
 * old sync ignored completely: a second feed reporting a draw that already exists. The
 * sighting is always recorded, so a later disagreement has a source to point at, and the
 * decision comes from `decideDrawSighting` (one source reports, two sources correct).
 *
 * Returns the decision so the caller can put it in its response, and null when the
 * database call failed - in which case nothing was changed, which is the safe outcome.
 */
export async function recordExistingDrawSighting(
  log: Logger,
  sighting: DrawSighting,
  stored: StoredDraw,
): Promise<ProvenanceDecision | null> {
  const { data: agreeingSources, error: sightingError } = await supabaseAdmin.rpc(
    'lotto_record_draw_sighting',
    {
      p_draw_number: sighting.drawNumber,
      p_source: sighting.source,
      p_draw_date: sighting.date,
      p_numbers: sighting.numbers,
      p_strong_number: sighting.strongNumber,
      p_raw_hash: sighting.rawHash,
    },
  );

  if (sightingError) {
    log.error(`Failed to record sighting for draw ${sighting.drawNumber}: ${sightingError.message}`);
    return null;
  }

  const agreeing = Array.isArray(agreeingSources) ? (agreeingSources as string[]) : [];
  const decision = decideDrawSighting(stored, sighting, agreeing.length);

  // 'insert' cannot happen here (the caller only calls this for a stored draw), so the two
  // kinds left are the ones with a decision to act on.
  if (decision.kind !== 'disagree' && decision.kind !== 'correct') return decision;

  if (decision.kind === 'disagree') {
    // One feed contradicting a stored draw. Keep what is stored, and make sure a human can
    // see it: this is the shape of a bad first insert that the old code would never have
    // noticed at all.
    log.error(
      `Draw ${sighting.drawNumber} disagrees with stored values from ${sighting.source}: ` +
      `${decision.differences.join('; ')} (agreeing sources: ${agreeing.join(',') || 'none'})`,
    );
    void telemetry.captureError(
      new Error(`Draw ${sighting.drawNumber} disagrees with ${sighting.source}`),
      {
        tags: { function: 'drawProvenance', step: 'disagree', draw: sighting.drawNumber, source: sighting.source },
        extra: { differences: decision.differences, agreeingSources: agreeing },
      },
    );
    return decision;
  }

  // Two or more feeds agree on values that contradict the stored row: correct it, drop the
  // matches computed from the old numbers, and say so.
  const { error: correctionError } = await supabaseAdmin.rpc('lotto_apply_draw_correction', {
    p_draw_number: sighting.drawNumber,
    p_draw_date: sighting.date,
    p_numbers: sighting.numbers,
    p_strong_number: sighting.strongNumber,
    p_sources: agreeing,
    p_reason: decision.differences.join('; '),
  });

  if (correctionError) {
    log.error(`Failed to correct draw ${sighting.drawNumber}: ${correctionError.message}`);
    void telemetry.captureError(correctionError, {
      tags: { function: 'drawProvenance', step: 'correct', draw: sighting.drawNumber },
    });
    return null;
  }

  log.warn(
    `Corrected draw ${sighting.drawNumber} from ${agreeing.join('+')}: ${decision.differences.join('; ')}`,
  );
  // A successful correction is a warning, not an error: it belongs in the same stream a
  // human watches, but it must not read as a failure of the sync that made it (#50 review).
  void telemetry.captureError(
    new Error(`Draw ${sighting.drawNumber} corrected from ${agreeing.join('+')}`),
    {
      level: 'warning',
      tags: { function: 'drawProvenance', step: 'correct', draw: sighting.drawNumber },
      extra: { differences: decision.differences, agreeingSources: agreeing },
    },
  );

  return decision;
}
