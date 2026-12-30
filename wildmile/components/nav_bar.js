"use client";
import {
  Image,
  Group,
  Button,
  Divider,
  Menu,
  Box,
  Burger,
  Drawer,
  ScrollArea,
  Avatar,
  UnstyledButton,
  Text,
  Center,
  rem,
} from "@mantine/core";
import {
  IconLogout,
  IconSettings,
  IconChevronDown,
  IconBriefcase,
} from "@tabler/icons-react";
import { useDisclosure } from "@mantine/hooks";
import Link from "next/link";
import { useUser } from "../lib/hooks";
import { usePathname } from "next/navigation";
import cx from "clsx";
import classes from "styles/nav.module.css";
import { useRef, useState } from "react";
const nav_tabs = [
  {
    label: "Home",
    link: "/",
  },
  {
    label: "Trash",
    link: "/trash",
    subitems: [
      {
        label: "New Log",
        link: "/trash/log",
      },
      {
        label: "History",
        link: "/trash/history",
      },
    ],
  },
  {
    label: "Plants",
    link: "/plants",
    subitems: [
      {
        label: "Species List",
        link: "/plants/species",
      },
    ],
  },
  // Subitems for projects need seeding somehow
  {
    label: "Projects",
    link: "/projects",
  },
  {
    label: "Camera Traps",
    link: "/cameratrap",
  },
];

// A nav bar link whose sub-pages open in a dropdown.
function NavDropdown({ tab }) {
  const [opened, setOpened] = useState(false);
  const press = useRef({ touch: false, wasOpen: false });

  return (
    <Menu
      trigger="click-hover"
      opened={opened}
      onChange={setOpened}
      transitionProps={{ exitDuration: 0 }}
      withinPortal
    >
      <Menu.Target>
        <Link
          href={tab.link}
          className={classes.link}
          onPointerDown={(event) => {
            press.current = {
              touch: event.pointerType === "touch",
              wasOpen: opened,
            };
          }}
          onClick={(event) => {
            // Touch screens can't hover, so the first tap opens the dropdown
            // and the second one follows the link.
            if (press.current.touch && !press.current.wasOpen) {
              event.preventDefault();
            }
          }}
        >
          <Center>
            <span className={classes.linkLabel}>{tab.label}</span>
            <IconChevronDown size={15} stroke={2.5} />
          </Center>
        </Link>
      </Menu.Target>
      <Menu.Dropdown>
        {tab.subitems.map((item) => (
          <Menu.Item
            key={item.label}
            component={Link}
            href={item.link}
            fz="md"
            fw={500}
            px="md"
            py="xs"
          >
            {item.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

// The same link in the phone menu, where the sub-pages expand below it.
function DrawerSection({ tab }) {
  const [opened, { toggle }] = useDisclosure(false);

  return (
    <>
      <button
        type="button"
        className={cx(classes.link, classes.linkButton)}
        onClick={toggle}
        aria-expanded={opened}
      >
        <Center>
          <span className={classes.linkLabel}>{tab.label}</span>
          <IconChevronDown
            size={15}
            stroke={2.5}
            style={{ transform: opened ? "rotate(180deg)" : undefined }}
          />
        </Center>
      </button>
      {opened && (
        <Box pl="md">
          {[
            { label: `${tab.label} home`, link: tab.link },
            ...tab.subitems,
          ].map((item) => (
            <Link
              key={item.label}
              href={item.link}
              className={classes.subLink}
            >
              {item.label}
            </Link>
          ))}
        </Box>
      )}
    </>
  );
}

function NavTabs({ Section }) {
  return nav_tabs.map((tab) =>
    tab.subitems ? (
      <Section key={tab.label} tab={tab} />
    ) : (
      <Link key={tab.label} href={tab.link} className={classes.link}>
        {tab.label}
      </Link>
    )
  );
}

// The root layout keeps this mounted between pages, so the key gives each page a
// new nav bar, with the phone menu, its sections and every dropdown closed.
export function HeaderNav({ children }) {
  return (
    <>
      <NavBar key={usePathname()} />
      {children}
    </>
  );
}

function NavBar() {
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] =
    useDisclosure(false);
  const [userMenuOpened, setUserMenuOpened] = useState(false);
  const { user, loading, mutate } = useUser();
  const pathname = usePathname();

  let photoSrc = "https://api.multiavatar.com/noname.png";

  if (user && user.profile) {
    if (user.profile.picture) {
      console.log(user.profile.picture);
    } else {
      photoSrc = "https://api.multiavatar.com/" + user.profile.name + ".png";
    }
  }

  const getLoginUrl = () => {
    return `/login?callbackUrl=${encodeURIComponent(pathname)}`;
  };

  async function handleLogout() {
    await fetch("/api/logout");
    mutate({ user: null });
  }

  return (
    <Box pb={10}>
      <header className={classes.header}>
        <Group justify="space-between" h="100%" wrap="nowrap">
          {user && user ? (
            <Link href="/">
              <Image
                src="/logo.png"
                alt="Urban River Logo"
                h="3.25rem"
                w="auto"
              />
            </Link>
          ) : (
            <Link href="/">
              <Image
                src="/logo.png"
                alt="Urban River Logo"
                h="3.25rem"
                w="auto"
              />
            </Link>
          )}

          <Group
            h="100%"
            gap={0}
            visibleFrom="sm"
            className={classes.hiddenMobile}
          >
            {user && user ? <NavTabs Section={NavDropdown} /> : null}
          </Group>

          <Group className={classes.hiddenMobile}>
            {user && user ? (
              <Menu
                width={260}
                position="bottom-end"
                transitionProps={{ transition: "pop-top-right" }}
                onClose={() => setUserMenuOpened(false)}
                onOpen={() => setUserMenuOpened(true)}
                withinPortal
              >
                <Menu.Target>
                  <UnstyledButton
                    className={cx(classes.user, {
                      [classes.userActive]: userMenuOpened,
                    })}
                  >
                    <Group gap={7} wrap="nowrap">
                      <Avatar
                        id="user-avatar"
                        src={photoSrc}
                        alt={
                          user.profile
                            ? user.profile.name || "Username"
                            : "Username"
                        }
                        radius="xl"
                        size={40}
                      />
                      {/* Without the name, everything fits on tablets */}
                      <Text fw={500} size="sm" lh={1} mr={3} visibleFrom="md">
                        {user.profile
                          ? user.profile.name || "Username"
                          : "Username"}
                      </Text>
                      <IconChevronDown size={15} stroke={2.5} />
                    </Group>
                  </UnstyledButton>
                </Menu.Target>
                <Menu.Dropdown>
                  <Link href="/profile">
                    <Menu.Item
                      leftSection={<IconSettings size="0.8rem" stroke={1.5} />}
                    >
                      Account settings
                    </Menu.Item>
                  </Link>
                  {user.roles && user.roles.length > 0 && (
                    <Link href="/admin">
                      <Menu.Item
                        leftSection={<IconBriefcase size="0.9rem" stroke={1.5} />}
                      >
                        Admin
                      </Menu.Item>
                    </Link>
                  )}
                  <Menu.Item
                    leftSection={<IconLogout size="0.9rem" stroke={1.5} />}
                    onClick={handleLogout}
                  >
                    Logout
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            ) : (
              <>
                <Link href={getLoginUrl()}>
                  <Button variant="default" id="login-button">
                    Log in
                  </Button>
                </Link>
                <Link href="/signup">
                  <Button>Sign up</Button>
                </Link>
              </>
            )}
          </Group>

          <Burger
            opened={drawerOpened}
            onClick={toggleDrawer}
            className={classes.hiddenDesktop}
          />
        </Group>
      </header>

      <Drawer
        opened={drawerOpened}
        onClose={closeDrawer}
        size="100%"
        padding="md"
        title="Navigation"
        className={classes.hiddenDesktop}
        zIndex={1000000}
      >
        <ScrollArea
          h={`calc(100vh - ${rem(60)})`}
          mx="-md"
          onClick={(event) => {
            // A link to the current page doesn't change the key, so close here
            if (event.target.closest("a")) closeDrawer();
          }}
        >
          <Divider my="sm" color={"dark"} />

          {user && user ? <NavTabs Section={DrawerSection} /> : null}

          <Divider my="sm" color={"dark"} />
          {user ? (
            <>
              <Link href="/profile" className={classes.link}>
                Account settings
              </Link>
              {user.roles?.length > 0 && (
                <Link href="/admin" className={classes.link}>
                  Admin
                </Link>
              )}
              <button
                type="button"
                className={cx(classes.link, classes.linkButton)}
                onClick={async () => {
                  await handleLogout();
                  closeDrawer();
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <Group justify="center" grow pb="xl" px="md">
              <Link href={getLoginUrl()}>
                <Button variant="default" fullWidth>
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button fullWidth>Sign up</Button>
              </Link>
            </Group>
          )}
        </ScrollArea>
      </Drawer>
    </Box>
  );
}
