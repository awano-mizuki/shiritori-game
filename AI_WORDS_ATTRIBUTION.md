# AI word list attribution

`ai_words.txt` combines common kana readings extracted from the
`words.json` file in [jkindrix/japanese-language-data](https://github.com/jkindrix/japanese-language-data)
with readings ranked by occurrence in Japanese Wikipedia text.

- Source file: <https://github.com/jkindrix/japanese-language-data/blob/main/data/core/words.json>
- Dataset version: 3.6.2; upstream JMdict date: 2026-04-06
- Retrieved: 2026-12-11
- License: [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/)

The extracted kana-reading list is also distributed under CC BY-SA 4.0. If you
share this data or a modified version, keep this attribution and use the same
license or a compatible one.

The Wikipedia-derived readings come from `data/enrichment/frequency-wikipedia.json`,
generated from the KFTT corpus (443,849 Japanese sentences from Wikipedia Kyoto
articles) tokenized with MeCab/UniDic. The source records were generated on
2026-04-14 and distributed under CC BY-SA 3.0 for KFTT and CC BY-SA 4.0 for the
Wikipedia source. Readings are taken from the linked vocabulary data; only
hiragana readings are included. The merged list also retains manually added
readings for words, places, and names absent from the source lists.
