import React, { useState } from 'react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Check, ChevronsUpDown } from 'lucide-react';
import { getUserDisplayName } from '../utils/userUtils';

export default function UserSearchSelect({ users, value, onValueChange, placeholder = "Select user", className }) {
  const [open, setOpen] = useState(false);

  const selectedUser = users.find(u => u.email === value);

  const getUserDisplay = (user) => {
    const name = getUserDisplayName(user);
    const roles = [];
    if (user.assigned_role) roles.push(user.assigned_role);
    if (user.assigned_role_secondary) roles.push(user.assigned_role_secondary);
    return roles.length > 0 ? `${name} (${roles.join('/')})` : name;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={`justify-between ${className}`}
        >
          {selectedUser ? getUserDisplay(selectedUser) : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[350px] p-0 bg-slate-700 border-slate-600">
        <Command className="bg-slate-700">
          <CommandInput placeholder="Search user..." className="bg-slate-700 text-white border-slate-600" />
          <CommandList className="max-h-60">
            <CommandEmpty>No user found.</CommandEmpty>
            <CommandGroup>
              {users.map((user) => (
                <CommandItem
                  key={user.email}
                  value={getUserDisplayName(user) || user.email}
                  onSelect={() => {
                    onValueChange(user.email);
                    setOpen(false);
                  }}
                  className="text-white hover:bg-slate-600"
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${value === user.email ? "opacity-100" : "opacity-0"}`}
                  />
                  {getUserDisplay(user)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}