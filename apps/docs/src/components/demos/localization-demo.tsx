import * as Icon from '@oakoss/ui/components/icons';
import {
  type PartialStrings,
  StringsProvider,
} from '@oakoss/ui/components/strings-provider';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { type ReactNode, useState } from 'react';
import {
  Button as AriaButton,
  I18nProvider,
  SearchField,
  useLocale,
} from 'react-aria-components';

// The app's own strings; React Aria translates its built-in ones (the clear
// button's label) itself.
const strings = {
  'ar-EG': {
    email: 'البريد الإلكتروني',
    pending: 'جارٍ الحفظ',
    save: 'حفظ',
    search: 'بحث',
  },
  'en-US': {
    email: 'Email',
    pending: 'Saving',
    save: 'Save',
    search: 'Search',
  },
} as const;

// The components' own text, once for the whole app.
const componentStrings: Record<keyof typeof strings, PartialStrings> = {
  'ar-EG': { required: { textField: 'أدخل قيمة.' } },
  'en-US': { required: { textField: 'Enter a value.' } },
};

type Locale = keyof typeof strings;

export function LocalizationDemo() {
  const [locale, setLocale] = useState<Locale>('en-US');
  const t = strings[locale];
  return (
    <div className="not-prose flex max-w-sm flex-col gap-4 rounded-lg border p-6">
      <LocaleButtons locale={locale} onChange={setLocale} />
      <I18nProvider locale={locale}>
        <StringsProvider strings={componentStrings[locale]}>
          <Directional>
            <Form
              onSubmit={(event) => {
                event.preventDefault();
              }}
              validationBehavior="aria"
            >
              <TextField isRequired label={t.email} type="email" />
              <SearchField className="flex flex-col gap-2">
                <FieldLabel>{t.search}</FieldLabel>
                <div className="relative">
                  <Input className="pe-9" />
                  <AriaButton className="absolute inset-y-0 end-2 my-auto size-6 rounded-sm text-muted-foreground">
                    <Icon.X aria-hidden className="mx-auto size-4" />
                  </AriaButton>
                </div>
              </SearchField>
              <Button pendingLabel={t.pending} type="submit">
                {t.save}
              </Button>
            </Form>
          </Directional>
        </StringsProvider>
      </I18nProvider>
    </div>
  );
}

// The page itself stays English, so the demo sets its own direction.
function Directional({ children }: { children: ReactNode }) {
  const { direction, locale } = useLocale();
  return (
    <div
      className="flex flex-col gap-4"
      data-testid="localized"
      dir={direction}
      lang={locale}
    >
      {children}
    </div>
  );
}

function LocaleButtons({
  locale,
  onChange,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
}) {
  return (
    <div className="flex gap-2">
      <Button
        intent="neutral"
        onPress={() => {
          onChange('en-US');
        }}
        size="sm"
        variant={locale === 'en-US' ? 'solid' : 'outline'}
      >
        English
      </Button>
      <Button
        intent="neutral"
        onPress={() => {
          onChange('ar-EG');
        }}
        size="sm"
        variant={locale === 'ar-EG' ? 'solid' : 'outline'}
      >
        العربية
      </Button>
    </div>
  );
}
