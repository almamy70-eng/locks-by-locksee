"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { track } from "@/lib/analytics";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea, Checkbox } from "@/components/ui/Field";
import { RatingInput } from "@/components/ui/Rating";
import { Alert } from "@/components/ui/Feedback";

/**
 * Formulaire de retour d'expérience post-activité.
 *
 * Déontologie appliquée, et non négociable :
 *   - le lien Google n'est proposé qu'APRÈS l'envoi du retour, jamais avant ;
 *   - il est proposé quelle que soit la note : rien ne filtre les clients
 *     mécontents vers un formulaire privé et les clients satisfaits vers Google ;
 *   - aucune contrepartie, aucune incitation, aucune suggestion de contenu ;
 *   - la publication du commentaire sur le site exige un consentement explicite,
 *     puis une modération manuelle.
 */
export function FeedbackForm({
  token,
  googleReviewUrl,
}: {
  token: string;
  googleReviewUrl: string | null;
}) {
  const { dict } = useI18n();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "already" | "error">(
    "idle",
  );

  const submit = async () => {
    if (rating === 0) return;
    setState("sending");

    try {
      const response = await fetch(`/api/feedback/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment, consentToPublish: consent }),
      });

      if (response.status === 409) {
        setState("already");
        return;
      }
      if (!response.ok) {
        setState("error");
        return;
      }

      track({ name: "leave_review", rating });
      setState("done");
    } catch {
      setState("error");
    }
  };

  if (state === "already") {
    return (
      <Card className="p-6 md:p-8">
        <h2 className="text-h3">{dict.feedback.alreadyTitle}</h2>
        <p className="mt-2 text-body text-ink-muted">{dict.feedback.alreadyBody}</p>
      </Card>
    );
  }

  if (state === "done") {
    return (
      <div className="space-y-6">
        <Card className="p-6 md:p-8">
          <h2 className="text-h3">{dict.feedback.thanksTitle}</h2>
          <p className="mt-2 text-body text-ink-muted">{dict.feedback.thanksBody}</p>
        </Card>

        <Card tone="sand" className="p-6 md:p-8">
          <h2 className="text-h3">{dict.feedback.googleTitle}</h2>
          <p className="mt-2 text-body text-ink-muted">{dict.feedback.googleBody}</p>

          {googleReviewUrl ? (
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-12 items-center rounded-full bg-action-500 px-6 text-button font-semibold text-white transition-colors hover:bg-action-600"
            >
              {dict.feedback.googleCta}
            </a>
          ) : (
            <p className="mt-5 text-caption text-ink-muted">
              {dict.feedback.googlePending}
            </p>
          )}
        </Card>
      </div>
    );
  }

  return (
    <Card className="p-6 md:p-8">
      <div className="space-y-6">
        <RatingInput
          value={rating}
          onChange={setRating}
          label={dict.feedback.ratingLabel}
          hint={dict.feedback.ratingHint}
        />

        <Textarea
          label={dict.feedback.commentLabel}
          placeholder={dict.feedback.commentPlaceholder}
          optionalLabel={dict.common.optional}
          rows={5}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />

        <Checkbox
          label={dict.feedback.consentLabel}
          checked={consent}
          onChange={setConsent}
        />

        {state === "error" ? (
          <Alert tone="danger" title={dict.states.errorTitle}>
            {dict.states.networkBody}
          </Alert>
        ) : null}

        <Button
          variant="action"
          size="lg"
          fullWidth
          disabled={rating === 0 || state === "sending"}
          onClick={() => void submit()}
        >
          {state === "sending" ? dict.feedback.submitting : dict.feedback.submit}
        </Button>
      </div>
    </Card>
  );
}
