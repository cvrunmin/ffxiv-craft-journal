## Food Item Attribute:
1. in ItemAction column, it should points to a row in ItemAction sheet
2. in the row in ItemAction sheet, the "Data[0]" column should be `48`, and the "Data[1]" should be the row number in ItemFood sheet, and the "Data[2]" should be the duration of the food effect in seconds.
3. in ItemFood sheet, we should read all columns except EXPBonusPercent. Group the column values by array index.

## The use of LevelSync glyph (\ue0be), HQ glyph (\ue03c) etc.
1. Download the special font from: https://img.finalfantasyxiv.com/lds/pc/global/fonts/FFXIV_Lodestone_SSF.woff
2. define the webfont in CSS:
```css
@font-face {
  font-family: 'FFXIV';
  src: url('FFXIV_Lodestone_SSF.woff') format('woff');
  unicode-range: U+E020-E0DB;
}
```

## mapping of attribute between BaseParam and ItemLevel
the column of ItemLevel can be mapped into row index of BaseParam directly

For example, Column #2 of ItemLevel `Vitality` can be mapped to Row #3 of BaseParam `耐力`.

## Source of Sheet and Schema

Sheet use https://github.com/fae-industries/xiv-data/tree/2943e87a40ab55270fff74ad003a31cb7627abe6 , located in `exd/tc`

Schema use https://github.com/xivdev/EXDSchema/tree/ver/2025.07.30.0000.0000