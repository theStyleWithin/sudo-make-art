# Switch NRO: run inside the devkitpro/devkita64 image (or with devkitPro installed).
#   make            -> SudoMakeArt.nro
#   make test       -> PC build of the editor, driven by simulated fingers
ifeq ($(DEVKITPRO),)
DEVKITPRO := /opt/devkitpro
endif
PREFIX := $(DEVKITPRO)/devkitA64/bin/aarch64-none-elf-
PORTLIBS := $(DEVKITPRO)/portlibs/switch
LIBNX := $(DEVKITPRO)/libnx
ARCH := -march=armv8-a+crc+crypto -mtune=cortex-a57 -mtp=soft -fPIE
SRC := source/app.cpp source/doc.cpp source/gfx.cpp source/picture.cpp
FLAGS := -std=gnu++17 -O2 -Wall -ffunction-sections
VERSION := 0.3.0

all: SudoMakeArt.nro

SudoMakeArt.elf: $(SRC) source/main_switch.cpp source/*.hpp
	$(PREFIX)g++ $(ARCH) $(FLAGS) -D__SWITCH__ -I$(LIBNX)/include -I$(PORTLIBS)/include -I$(PORTLIBS)/include/SDL2 -I$(PORTLIBS)/include/freetype2 \
	  $(SRC) source/main_switch.cpp -specs=$(LIBNX)/switch.specs -L$(PORTLIBS)/lib -L$(LIBNX)/lib \
	  `$(PORTLIBS)/bin/aarch64-none-elf-pkg-config --libs sdl2 freetype2 libpng libjpeg libwebp` -lnx -o $@

SudoMakeArt.nacp:
	$(DEVKITPRO)/tools/bin/nacptool --create "Sudo Make Art" "Gamehopper" "$(VERSION)" $@

SudoMakeArt.nro: SudoMakeArt.elf SudoMakeArt.nacp icon.jpg
	$(DEVKITPRO)/tools/bin/elf2nro $< $@ --icon=icon.jpg --nacp=SudoMakeArt.nacp

test: source/*.cpp source/*.hpp tests/harness.cpp
	g++ $(FLAGS) -g -fsanitize=address,undefined -Isource `pkg-config --cflags freetype2 libpng libjpeg libwebp` $(SRC) tests/harness.cpp `pkg-config --libs freetype2 libpng libjpeg libwebp` -o tests/harness
	./tests/harness

clean:
	rm -f SudoMakeArt.elf SudoMakeArt.nacp SudoMakeArt.nro tests/harness
