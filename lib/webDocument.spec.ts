import { applyDocumentLanguage } from './webDocument';

function fakeDocument(): Document {
  const attrs: Record<string, string> = {};
  const documentElement = {
    get lang() {
      return attrs.lang ?? '';
    },
    set lang(value: string) {
      attrs.lang = value;
    },
    get dir() {
      return attrs.dir ?? '';
    },
    set dir(value: string) {
      attrs.dir = value;
    },
  };
  return { documentElement } as unknown as Document;
}

describe('applyDocumentLanguage', () => {
  it('sets lang and dir for Hebrew', () => {
    const doc = fakeDocument();
    applyDocumentLanguage('he', true, doc, 'web');
    expect(doc.documentElement.lang).toBe('he');
    expect(doc.documentElement.dir).toBe('rtl');
  });

  it('sets lang and dir for English, Russian and Arabic', () => {
    const doc = fakeDocument();
    applyDocumentLanguage('en', false, doc, 'web');
    expect([doc.documentElement.lang, doc.documentElement.dir]).toEqual(['en', 'ltr']);
    applyDocumentLanguage('ru', false, doc, 'web');
    expect([doc.documentElement.lang, doc.documentElement.dir]).toEqual(['ru', 'ltr']);
    applyDocumentLanguage('ar', true, doc, 'web');
    expect([doc.documentElement.lang, doc.documentElement.dir]).toEqual(['ar', 'rtl']);
  });

  it('does nothing on native, where there is no document', () => {
    const doc = fakeDocument();
    applyDocumentLanguage('he', true, doc, 'ios');
    expect(doc.documentElement.lang).toBe('');
    applyDocumentLanguage('he', true, undefined, 'web');
    expect(doc.documentElement.lang).toBe('');
  });
});
