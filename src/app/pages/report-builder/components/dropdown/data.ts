export interface RBDropdownProps {
  height?: number;
  // What the dropdown sets, e.g. "Sort by". Names the button with its value.
  label?: string;
  fontSize?: string;
  width?: string | number;
  dropdownSelected: string;
  fixedIcon?: React.ReactElement;
  handleDropdownChange: (value: string) => void;
  dropdownItems: { value: string; label: string }[];
}
