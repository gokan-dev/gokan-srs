import type { GrammarBrowseIndex } from "@gokan/dataset-schema";
import { PageHeader } from "../../components/PageHeader";
import { TabNav } from "../../components/ui/TabNav";
import { BASE_FORMS_PATH } from "../../utils/navigation.utils";

const TABS = [
    { label: 'Curriculum', to: '/grammar/chapters' },
    { label: 'All points', to: '/grammar/browse' },
    { label: 'Base forms', to: BASE_FORMS_PATH },
];

/** The Grammar home's shared header: the title, the curriculum's size, and its tabs. */
export function GrammarHomeHeader({ stats }: { stats: GrammarBrowseIndex['stats'] | null }) {
    return (
        <>
            <PageHeader
                title="Grammar"
                subtitle={stats ? `${stats.introduced.toLocaleString('en-US')} points in ${stats.chapters} chapters` : undefined}
                className="mb-4"
            />
            <TabNav label="Grammar" tabs={TABS} className="mb-8" />
        </>
    );
}
