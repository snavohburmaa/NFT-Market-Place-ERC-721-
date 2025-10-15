const { expect } = require("chai");

const toWei = (num) => ethers.utils.parseEther(num.toString());
const fromWei = (num) => ethers.utils.formatEther(num);

describe("NFTMarketplace", function() {
    let deployer,addr1,addr2, nft, marketplace;
    let feePercent = 1;
    let URI = "Sample URI";

    beforeEach(async function() {
        const NFT = await ethers.getContractFactory("NFT");
        const Marketplace = await ethers.getContractFactory("Marketplace");
        [deployer, addr1, addr2] = await ethers.getSigners();

        nft = await NFT.deploy();
        marketplace = await Marketplace.deploy(feePercent);
    });  

    describe("Deployment", function() {
        it("Should track name and symbol of NFT", async function() {
            expect(await nft.name()).to.equal("Dapp NFT");
            expect(await nft.symbol()).to.equal("DAPP");
        });
        it("Should track feeAccount and feePercent of Marketplace", async function(){
            expect(await marketplace.feeAccount()).to.equal(deployer.address);
            expect(await marketplace.feePercent()).to.equal(feePercent);
        });
    });
    describe("Minting NFT", function(){
        it("Should track each minted NFT", async function (){
            await nft.connect(addr1).mint(URI);
            expect(await nft.tokenCount()).to.equal(1);
            expect(await nft.ownerOf(1)).to.equal(addr1.address);
            expect(await nft.tokenURI(1)).to.equal(URI);

            await nft.connect(addr2).mint(URI);
            expect(await nft.tokenCount()).to.equal(2);
            expect(await nft.ownerOf(2)).to.equal(addr2.address);
            expect(await nft.tokenURI(2)).to.equal(URI);
        });
    });
    describe("Making marketplace items", function(){
        beforeEach(async function(){
            await nft.connect(addr1).mint(URI);
            await nft.connect(addr1).setApprovalForAll(marketplace.address, true);
        });   
        it("Should track newly created items, transfer NFT from seller to Marketplace n emitted Offered event", async function (){
            await expect(marketplace.connect(addr1).makeItem(nft.address, 1 , toWei(1)))
                .to.emit(marketplace,"Offered")
                .withArgs(
                    1,
                    nft.address,
                    toWei(1),
                    addr1.address,
                    1
                );
                expect(await nft.ownerOf(1)).to.equal(marketplace.address);

                expect(await marketplace.itemCount()).to.equal(1);
                const item = await marketplace.items(1);
                expect(item.itemId).to.equal(1);
                expect(item.nft).to.equal(nft.address);
                expect(item.tokenId).to.equal(1);
                expect(item.price).to.equal(toWei(1));                
                expect(item.sold).to.equal(false);
        });

        it("Should fail if price is set to zero", async function(){
            await expect(
                marketplace.connect(addr1).makeItem(nft.address, 1, 0)
            ).to.be.revertedWith("Price must be greater than zero");
        })
     });
     describe("Buying marketplace items", function(){

        let price = 2;
        let totalPriceInWei;

        beforeEach(async function(){
            await nft.connect(addr1).mint(URI);//addr1 mint 
            await nft.connect(addr1).setApprovalForAll(marketplace.address, true);//approve to send
            await marketplace.connect(addr1).makeItem(nft.address,1,toWei(price));//addr1 make nft a marketplace item
        })
        it("should update items as sold, pay seller, trasfer NFT to buyer, charge fees, emit Bought event", async function(){
            const sellerInitialEthBal = await addr1.getBalance();
            const feeAccountInitialEthBal = await deployer.getBalance();

            totalPriceInWei = await marketplace.getTotalPrice(1);

            await expect(marketplace.connect(addr2).purchaseItem(1,{value: totalPriceInWei}))
                .to.emit(marketplace,"Bought")
                .withArgs(
                    1,
                    nft.address,
                    totalPriceInWei,
                    addr1.address,
                    1,
                    addr2.address
                )
            const sellerFinalEthBal = await addr1.getBalance();
            const feeAccountFinalEthBal = await deployer.getBalance();
            //seller get payment 
            expect(+ fromWei(sellerFinalEthBal)).to.equal(+ price + + fromWei(sellerInitialEthBal));

            const fee = (feePercent/100)*price;

            expect(+ fromWei(feeAccountFinalEthBal)).to.equal(+ fee + + fromWei(feeAccountInitialEthBal));
            // buyer own nft
            expect(await nft.ownerOf(1)).to.equal(addr2.address);
            expect((await marketplace.items(1)).sold).to.equal(true);

        })



        // test failed cases
        it("Should fail for invalid item ids, not enough ether", async function(){
            //invalid item ids
            await expect(
                marketplace.connect(addr2).purchaseItem(2, {value: totalPriceInWei})
            ).to.be.revertedWith("item doesn't exist");
            await expect(
                marketplace.connect(addr2).purchaseItem(0, {value: totalPriceInWei})
            ).to.be.revertedWith("item doesn't exist");  
            
            //not enough ether
            await expect(
                marketplace.connect(addr2).purchaseItem(1, {value: toWei(price)})
            ).to.be.revertedWith("not enouth ether for item price and market fee");
            
            //addr2 buy item1 and another also try to buy item 1 after sold
            await marketplace.connect(addr2).purchaseItem(1, {value: totalPriceInWei});

            await expect(
                marketplace.connect(deployer).purchaseItem(1, {value: totalPriceInWei})
            ).to.be.revertedWith("item already sold");
        });



     });
});