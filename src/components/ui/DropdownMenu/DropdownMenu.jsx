import { Dropdown as AntDropdown, Menu } from 'antd';

const DropdownMenu = ({ menu, overlay, children, ...props }) => {
  const dropdownProps = {
    ...props,
    ...(menu ? { menu } : {}),
    ...(overlay ? { overlay } : {}),
  };

  return (
    <AntDropdown {...dropdownProps}>
      {children}
    </AntDropdown>
  );
};

const DropdownMenuItem = Menu.Item;
const DropdownMenuSeparator = Menu.Divider;
const DropdownMenuGroup = Menu.ItemGroup;

export {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  Menu as DropdownMenuContent,
};
