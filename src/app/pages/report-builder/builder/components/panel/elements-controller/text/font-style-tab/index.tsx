import React from "react";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";

import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import {
  weightOptions,
  fontFamilyOptions,
  fontSizeOptions,
} from "app/components/rich-text-editor/data";
import ParagraphAdd from "app/assets/vectors/RBParagraphAdd.svg?react";
import ParagraphRemove from "app/assets/vectors/RBParagraphRemove.svg?react";
import ListBulleted from "app/assets/vectors/RBListBulleted.svg?react";
import ListNumbered from "app/assets/vectors/RBListNumbered.svg?react";
import Strikethrough from "app/assets/vectors/RBStrikethrough.svg?react";
import Underline from "app/assets/vectors/RBUnderline.svg?react";
import Blockquotes from "app/assets/vectors/RBBlockquotes.svg?react";
import LinkIcon from "app/assets/vectors/RBLink.svg?react";

import { Editor, useEditorState } from "@tiptap/react";
import {
  FormatAlignLeft,
  FormatAlignRight,
  FormatAlignCenter,
} from "@mui/icons-material";
import { ColorPicker } from "app/components/color-picker/example";
import { ColorService } from "app/components/color-picker/utils/color";
import AlignButtons from "./align-buttons";
import TextField from "../../components/textfield";
import { appendPx, removePx } from "app/utils/formatPx";
import SelectField from "../../components/selectfield";

export const RTEToolbar: React.FC<{ editor: Editor }> = ({ editor }) => {
  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      return {
        isBold: ctx.editor.isActive("bold"),
        isItalic: ctx.editor.isActive("italic"),
        isUnderlined: ctx.editor.isActive("underline"),
        color: ctx.editor.getAttributes("textStyle").color ?? "#000000",
        bgColor:
          ctx.editor.getAttributes("textStyle").backgroundColor ??
          "transparent",
        fontSize: ctx.editor.getAttributes("textStyle").fontSize ?? "16px",
        isNormalText: ctx.editor.isActive("paragraph"),
        isTitle: ctx.editor.isActive("heading", { level: 10 }),
        isSubtitle: ctx.editor.isActive("heading", { level: 11 }),
        isH1: ctx.editor.isActive("heading", { level: 1 }),
        isH2: ctx.editor.isActive("heading", { level: 2 }),
        isH3: ctx.editor.isActive("heading", { level: 3 }),
        isAlignLeft: ctx.editor.isActive({ textAlign: "left" }),
        isAlignCenter: ctx.editor.isActive({ textAlign: "center" }),
        isAlignRight: ctx.editor.isActive({ textAlign: "right" }),
        isAlignJustify: ctx.editor.isActive({ textAlign: "justify" }),
        isBulletList: ctx.editor.isActive("bulletList") ?? false,
        isOrderedList: ctx.editor.isActive("orderedList") ?? false,
        isBlockquote: ctx.editor.isActive("blockquote") ?? false,
        isStrikethrough: ctx.editor.isActive("strike") ?? false,
        isLink: ctx.editor.isActive("link") ?? false,
        isFontFamilyInter: ctx.editor.isActive("textStyle", {
          fontFamily: "Inter",
        }),
        isFontFamilyArial: ctx.editor.isActive("textStyle", {
          fontFamily: "Arial",
        }),
        isFontFamilyTimesNewRoman: ctx.editor.isActive("textStyle", {
          fontFamily: "Times New Roman",
        }),
        isFontFamilyCourierNew: ctx.editor.isActive("textStyle", {
          fontFamily: "Courier New",
        }),
        fontFamily: ctx.editor.getAttributes("textStyle").fontFamily || "Inter",
        // Pasted <strong>/<b> and Cmd+B apply the bold mark rather than a
        // textStyle weight; it renders as bolder, so surface it as 700.
        fontWeight: ctx.editor.isActive("bold")
          ? "700"
          : ctx.editor.getAttributes("textStyle").fontWeight || "400",
        letterSpacing:
          ctx.editor.getAttributes("textStyle").letterSpacing || "0px",
        lineHeight: ctx.editor.getAttributes("textStyle").lineHeight || "Auto",
      };
    },
  });

  const onWeightChange = (value: string) => {
    const weight = weightOptions.find((option) => option.value === value);
    if (!weight) return;
    // Drop any bold mark so the chosen weight isn't overridden by <strong>.
    if (weight?.value.includes("italic")) {
      editor
        .chain()
        .focus()
        .unsetBold()
        .setItalic()
        .setFontWeight(weight.value.split("+")[0])
        .run();
    } else {
      editor
        .chain()
        .focus()
        .unsetBold()
        .unsetItalic()
        .setFontWeight(weight.value)
        .run();
    }
  };

  const onFontSizeChange = (value: string) => {
    const valueNumber = Number(value.replace("px", ""));
    if (valueNumber < 1) return;
    editor
      .chain()
      .focus()
      .setFontSize(valueNumber.toString() + "px")
      .run();
  };

  const onLetterSpacingChange = (value: string) => {
    editor.chain().setLetterSpacing(value).run();
  };
  const onLineHeightChange = (value: string) => {
    editor.chain().setLineHeight(value).run();
  };

  const onFontFamilyChange = (value: string) => {
    editor.chain().focus().setFontFamily(value).run();
  };
  const addIndent = () => {};

  const removeIndent = () => {};

  const setLink = () => {
    const url = prompt("Enter URL:");
    if (url) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    }
  };

  const fontWeightValue = React.useMemo(() => {
    const selected = weightOptions.find(
      (option) =>
        option.value ===
        editorState.fontWeight + (editorState.isItalic ? "+italic" : ""),
    );
    return selected ? selected.value : "";
  }, [editorState.fontWeight, editorState.isItalic]);

  const makeHighlightVisible = (hex: string) =>
    hex.length === 9 && hex.toLowerCase().endsWith("00")
      ? hex.slice(0, 7)
      : hex;

  return (
    <Box
      sx={{
        gap: "16px",
        width: "100%",
        display: "flex",
        borderRadius: "8px",
        padding: "16px 8px 16px 8px",
        flexDirection: "column",
        bgcolor: "#f8f9fa",

        ".icon-button": {
          padding: "0 5.143px",
          borderRadius: "3.6px",
          border: "0.5px solid #98A1AA",
          width: "36px",
          height: "36px",
          background: "#fff",
          ":hover": { background: "#f1f3f5" },
        },
        ".active-icon-button": {
          background: "#3154F4",
          borderRadius: "3.6px",
          width: "36px",
          height: "36px",
          svg: {
            path: {
              fill: "#fff",
              stroke: "#fff",
            },
          },
        },
      }}
    >
      <SelectField
        label="Font"
        value={removePx(editorState.fontFamily)}
        onChange={(value) => onFontFamilyChange(appendPx(value))}
        options={fontFamilyOptions}
        width="100%"
      />

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <SelectField
          label="Weight"
          value={fontWeightValue}
          onChange={onWeightChange}
          options={weightOptions}
          width="134px"
        />

        <SelectField
          label="Size"
          value={removePx(editorState.fontSize)}
          onChange={(value) => onFontSizeChange(appendPx(value))}
          options={fontSizeOptions}
          width="134px"
        />
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <TextField
            label="Line Height"
            value={editorState.lineHeight}
            onChange={onLineHeightChange}
            width="134px"
          />
        </Box>
        <Box>
          <TextField
            label="Letter Spacing"
            value={removePx(editorState.letterSpacing)}
            onChange={(value) => onLetterSpacingChange(appendPx(value))}
            width="134px"
            type="number"
          />
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "13px" }}>
          {/* Alignment */}
          <IconButton
            aria-label="Align left"
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            className={
              editorState.isAlignLeft ? "active-icon-button" : "icon-button"
            }
          >
            <FormatAlignLeft fontSize="small" htmlColor="#495057" />
          </IconButton>
          <IconButton
            aria-label="Align center"
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            className={
              editorState.isAlignCenter ? "active-icon-button" : "icon-button"
            }
          >
            <FormatAlignCenter fontSize="small" htmlColor="#495057" />
          </IconButton>
          <IconButton
            aria-label="Align right"
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
            className={
              editorState.isAlignRight ? "active-icon-button" : "icon-button"
            }
          >
            <FormatAlignRight fontSize="small" htmlColor="#495057" />
          </IconButton>
        </Box>
        <AlignButtons />
      </Box>

      <Divider orientation="vertical" flexItem />
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <Box>
          <Typography
            sx={{ color: "#373D43", fontSize: "14px", marginBottom: "8px" }}
          >
            Text Color
          </Typography>

          <ColorPicker
            label="Text Color"
            color={ColorService.convert("hex", editorState.color)}
            onChange={(color) => {
              editor.chain().setColor(color.hex).run();
            }}
            disabled={false}
            onResetColor={() => {
              editor.chain().setColor("#000000").run();
            }}
            onChangeComplete={() => {}}
          />
        </Box>
        <Box>
          <Typography
            sx={{ color: "#373D43", fontSize: "14px", marginBottom: "8px" }}
          >
            Highlight Color
          </Typography>

          <ColorPicker
            label="Highlight Color"
            color={
              editorState.bgColor === "transparent"
                ? null
                : ColorService.convert("hex", editorState.bgColor)
            }
            onChange={(color) => {
              editor
                .chain()
                .setBackgroundColor(makeHighlightVisible(color.hex))
                .run();
            }}
            disabled={false}
            onResetColor={() => {
              editor.chain().setBackgroundColor("transparent").run();
            }}
            onChangeComplete={() => {}}
          />
        </Box>
      </Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: "13px" }}>
          {/* Indent / Outdent / Bullet list */}
          <IconButton
            aria-label="Increase indent"
            onClick={() => addIndent()}
            className="icon-button"
          >
            <ParagraphAdd />
          </IconButton>
          <IconButton
            aria-label="Decrease indent"
            onClick={() => removeIndent()}
            className="icon-button"
          >
            <ParagraphRemove />
          </IconButton>
          <IconButton
            aria-label="Bulleted list"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={
              editorState.isBulletList ? "active-icon-button" : "icon-button"
            }
          >
            <ListBulleted />
          </IconButton>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: "13px" }}>
          {/* Lists */}

          <IconButton
            aria-label="Numbered list"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={
              editorState.isOrderedList ? "active-icon-button" : "icon-button"
            }
          >
            <ListNumbered />
          </IconButton>

          {/* Strikethrough */}
          <IconButton
            aria-label="Strikethrough"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={
              editorState.isStrikethrough ? "active-icon-button" : "icon-button"
            }
          >
            <Strikethrough />
          </IconButton>
          {/* Underline */}

          <IconButton
            aria-label="Underline"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={
              editorState.isUnderlined ? "active-icon-button" : "icon-button"
            }
          >
            <Underline />
          </IconButton>
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: "13px" }}>
        {/* Link */}
        <IconButton
          aria-label="Link"
          onClick={setLink}
          className={editorState.isLink ? "active-icon-button" : "icon-button"}
        >
          <LinkIcon />
        </IconButton>
        {/* Blockquote */}
        <IconButton
          aria-label="Quote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={
            editorState.isBlockquote ? "active-icon-button" : "icon-button"
          }
        >
          <Blockquotes />
        </IconButton>
      </Box>
    </Box>
  );
};
