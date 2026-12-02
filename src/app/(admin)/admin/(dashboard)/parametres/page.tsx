import { getSettings } from "@/server/repositories/settings.repository";
import { missingRequiredSettings } from "@/types/settings";
import { AdminPageHeader, AdminSection } from "@/features/admin/components/AdminUI";
import { SettingsEditor } from "@/features/admin/components/SettingsEditor";
import { Alert } from "@/components/ui/Feedback";

export const dynamic = "force-dynamic";

const FIELD_LABELS: Record<string, string> = {
  phone: "téléphone",
  email: "e-mail",
  addressLine: "adresse du point d'accueil",
  city: "commune",
  coordinates: "coordonnées GPS",
};

/**
 * Informations de l'établissement.
 *
 * Écran central de la mise en ligne : tant que les champs requis sont vides,
 * le site masque les blocs correspondants et le tableau de bord le signale.
 */
export default async function AdminSettingsPage() {
  const settings = await getSettings();
  const missing = missingRequiredSettings(settings);

  return (
    <>
      <AdminPageHeader
        title="Informations de l'établissement"
        subtitle={
          missing.length === 0
            ? "Toutes les informations nécessaires sont renseignées"
            : `${missing.length} information(s) encore nécessaire(s) avant la mise en ligne`
        }
      />

      <AdminSection>
        {missing.length > 0 ? (
          <Alert
            tone="warning"
            title="À compléter avant la mise en ligne"
            className="mb-6 max-w-2xl"
          >
            Il manque : {missing.map((key) => FIELD_LABELS[key] ?? key).join(", ")}.
            <span className="mt-1 block">
              Le site reste réservable en attendant : les blocs concernés sont
              simplement masqués plutôt que remplis avec des valeurs inventées.
            </span>
          </Alert>
        ) : null}

        <SettingsEditor settings={settings} />
      </AdminSection>
    </>
  );
}
