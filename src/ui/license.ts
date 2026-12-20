/** The address of the text of a Creative Commons license, such as "CC BY-SA 2.0". Others have none. */
export function licenseUrl(license: string): string | undefined {
  if (/^CC0\b/i.test(license)) return 'https://creativecommons.org/publicdomain/zero/1.0/'
  const [, terms, version] = /^CC (BY(?:-(?:NC|ND|SA))*) (\d\.\d)$/i.exec(license) ?? []
  return terms && `https://creativecommons.org/licenses/${terms.toLowerCase()}/${version}/`
}
