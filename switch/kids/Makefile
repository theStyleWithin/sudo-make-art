# Switch NRO: run inside the devkitpro/devkita64 image (or with devkitPro installed).
#   make            -> SudoMakeArtKids.nro
#   make test       -> PC build of the editor, driven by simulated fingers
ifeq ($(DEVKITPRO),)
DEVKITPRO := /opt/devkitpro
endif
PREFIX := $(DEVKITPRO)/devkitA64/bin/aarch64-none-elf-
PORTLIBS := $(DEVKITPRO)/portlibs/switch
LIBNX := $(DEVKITPRO)/libnx
ARCH := -march=armv8-a+crc+crypto -mtune=cortex-a57 -mtp=soft -fPIE
SRC := source/app.cpp source/doc.cpp source/gfx.cpp
FLAGS := -std=gnu++17 -O2 -Wall -ffunction-sections
VERSION := 0.1.0

all: SudoMakeArtKids.nro

SudoMakeArtKids.elf: $(SRC) source/main_switch.cpp source/*.hpp
	$(PREFIX)g++ $(ARCH) $(FLAGS) -D__SWITCH__ -I$(LIBNX)/include -I$(PORTLIBS)/include -I$(PORTLIBS)/include/SDL2 -I$(PORTLIBS)/include/freetype2 \
	  $(SRC) source/main_switch.cpp -specs=$(LIBNX)/switch.specs -L$(PORTLIBS)/lib -L$(LIBNX)/lib \
	  `$(PORTLIBS)/bin/aarch64-none-elf-pkg-config --libs sdl2 freetype2 libpng` -lnx -o $@

SudoMakeArtKids.nacp:
	$(DEVKITPRO)/tools/bin/nacptool --create "Sudo Make Art Kids" "Gamehopper" "$(VERSION)" $@

SudoMakeArtKids.nro: SudoMakeArtKids.elf SudoMakeArtKids.nacp icon.jpg
	$(DEVKITPRO)/tools/bin/elf2nro $< $@ --icon=icon.jpg --nacp=SudoMakeArtKids.nacp

test: source/*.cpp source/*.hpp tests/harness.cpp
	g++ $(FLAGS) -g -fsanitize=address,undefined -Isource `pkg-config --cflags freetype2 libpng` $(SRC) tests/harness.cpp `pkg-config --libs freetype2 libpng` -o tests/harness
	./tests/harness

clean:
	rm -f SudoMakeArtKids.elf SudoMakeArtKids.nacp SudoMakeArtKids.nro tests/harness
